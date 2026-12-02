import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  automationActions,
  automationExecutions,
  automationKeywords,
  automations,
  automationTriggers,
  conversations,
  instagramConnections,
  messages,
  notifications,
  resources,
  webhookEvents,
} from "@/db/schema";
import { decryptSecret } from "@/lib/crypto";
import { InstagramCommentService } from "@/services/instagram/comment.service";
import { InstagramMessagingService } from "@/services/instagram/messaging.service";
import { MetaApiError, type NormalizedWebhookEvent } from "@/services/instagram/types";
import {
  formatDmMessage,
  matchKeywords,
  pickPublicReply,
  shouldIgnoreActor,
  type LogicalOperator,
  type MatchMode,
} from "./matcher";

export async function processNormalizedWebhookEvent(
  webhookEventId: string,
  event: NormalizedWebhookEvent,
  options?: { simulate?: boolean }
): Promise<{ status: "processed" | "ignored" | "failed"; executions: number }> {
  try {
    // 1. Ignore message echoes or unknown events safely
    if (event.eventType === "message_echoes" || event.eventType === "unknown") {
      await db
        .update(webhookEvents)
        .set({ status: "ignored", processedAt: new Date() })
        .where(eq(webhookEvents.id, webhookEventId));
      return { status: "ignored", executions: 0 };
    }

    // 2. Find connected Instagram account
    const [connection] = await db
      .select()
      .from(instagramConnections)
      .where(
        and(
          eq(instagramConnections.igUserId, event.igUserId),
          eq(instagramConnections.status, "connected")
        )
      )
      .limit(1);

    if (!connection) {
      await db
        .update(webhookEvents)
        .set({
          status: "ignored",
          errorMessage: "No active Instagram connection found for this account ID",
          processedAt: new Date(),
        })
        .where(eq(webhookEvents.id, webhookEventId));
      return { status: "ignored", executions: 0 };
    }

    await db
      .update(webhookEvents)
      .set({ workspaceId: connection.workspaceId })
      .where(eq(webhookEvents.id, webhookEventId));

    const isSimulated = Boolean(options?.simulate || connection.isSimulated);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    // 3. If incoming DM, record conversation + inbound message in Inbox
    let conversationId: string | null = null;
    if (event.eventType === "messages" && event.actorId) {
      const [existingConv] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.connectionId, connection.id),
            eq(conversations.igParticipantId, event.actorId)
          )
        )
        .limit(1);

      if (existingConv) {
        conversationId = existingConv.id;
        await db
          .update(conversations)
          .set({
            unreadCount: existingConv.unreadCount + 1,
            lastMessagePreview: (event.text || "").slice(0, 140),
            lastMessageAt: new Date(),
          })
          .where(eq(conversations.id, existingConv.id));
      } else {
        const [createdConv] = await db
          .insert(conversations)
          .values({
            workspaceId: connection.workspaceId,
            connectionId: connection.id,
            igParticipantId: event.actorId,
            participantUsername: event.actorUsername ?? null,
            source: "webhook",
            unreadCount: 1,
            lastMessagePreview: (event.text || "").slice(0, 140),
            lastMessageAt: new Date(),
          })
          .returning({ id: conversations.id });
        conversationId = createdConv.id;
      }

      await db.insert(messages).values({
        conversationId,
        workspaceId: connection.workspaceId,
        direction: "inbound",
        senderType: "user",
        text: event.text || "",
        externalMessageId: event.messageId ?? null,
        isHistorical: false,
      });
    }

    // 4. Load active automations for this connection
    const activeAutomations = await db
      .select()
      .from(automations)
      .where(
        and(
          eq(automations.connectionId, connection.id),
          eq(automations.status, "active"),
          isNull(automations.deletedAt)
        )
      );

    if (activeAutomations.length === 0) {
      await db
        .update(webhookEvents)
        .set({ status: "processed", processedAt: new Date() })
        .where(eq(webhookEvents.id, webhookEventId));
      return { status: "processed", executions: 0 };
    }

    let executedCount = 0;
    const accessToken = isSimulated
      ? "simulated_token"
      : decryptSecret(connection.encryptedAccessToken);

    for (const automation of activeAutomations) {
      // Media scope check for comment events
      if (event.eventType === "comments") {
        if (automation.igMediaId && automation.igMediaId !== event.mediaId) {
          continue;
        }
        // Ignore reply comments unless top-level
        if (event.parentCommentId) {
          continue;
        }
      }

      const [trigger] = await db
        .select()
        .from(automationTriggers)
        .where(eq(automationTriggers.automationId, automation.id))
        .limit(1);

      const [action] = await db
        .select()
        .from(automationActions)
        .where(eq(automationActions.automationId, automation.id))
        .limit(1);

      if (!trigger || !action) continue;

      // Trigger type compatibility
      const isCommentEvent = event.eventType === "comments";
      const isDmEvent = event.eventType === "messages";

      if (
        isCommentEvent &&
        !["any_comment", "keyword_comment", "multi_trigger"].includes(
          trigger.triggerType
        )
      ) {
        continue;
      }

      if (
        isDmEvent &&
        !["dm_keyword", "multi_trigger"].includes(trigger.triggerType)
      ) {
        continue;
      }

      // Actor filtering
      if (
        shouldIgnoreActor({
          actorId: event.actorId,
          actorUsername: event.actorUsername,
          ownerIgUserId: connection.igUserId,
          ownerUsername: connection.username,
          ignoreOwnerComments: trigger.ignoreOwnerComments,
          excludedUsernames: trigger.excludedUsernames || [],
        })
      ) {
        continue;
      }

      // First-time commenter check
      if (trigger.firstTimeCommenterOnly && event.actorId) {
        const [prior] = await db
          .select({ id: automationExecutions.id })
          .from(automationExecutions)
          .where(
            and(
              eq(automationExecutions.automationId, automation.id),
              eq(automationExecutions.igActorId, event.actorId),
              eq(automationExecutions.status, "success")
            )
          )
          .limit(1);

        if (prior) {
          continue;
        }
      }

      // Keyword evaluation
      const keywords = await db
        .select()
        .from(automationKeywords)
        .where(eq(automationKeywords.automationId, automation.id));

      let matchedKeyword: string | null = null;
      let keywordResourceId: string | null = null;
      let keywordCustomDm: string | null = null;

      if (trigger.triggerType !== "any_comment") {
        const result = matchKeywords(event.text || "", keywords, {
          matchMode: trigger.matchMode as MatchMode,
          logicalOperator: trigger.logicalOperator as LogicalOperator,
          caseSensitive: trigger.caseSensitive,
        });

        if (!result.matched) {
          // For DM keyword automations, optionally use fallback if no keyword matched
          if (!(isDmEvent && action.fallbackDmText)) {
            continue;
          }
        } else if (result.matchedRule) {
          matchedKeyword = result.matchedRule.keyword;
          keywordResourceId = result.matchedRule.resourceId ?? null;
          keywordCustomDm = result.matchedRule.customDmText ?? null;
        }
      }

      // Prevent duplicate execution for same commentId
      if (event.commentId) {
        const [dup] = await db
          .select({ id: automationExecutions.id })
          .from(automationExecutions)
          .where(
            and(
              eq(automationExecutions.automationId, automation.id),
              eq(automationExecutions.igCommentId, event.commentId)
            )
          )
          .limit(1);
        if (dup) continue;
      }

      // Resolve resources to attach
      const targetResourceIds = keywordResourceId
        ? [keywordResourceId]
        : action.resourceIds || [];

      const linkedResources =
        targetResourceIds.length > 0
          ? await db
              .select({ id: resources.id, name: resources.name, slug: resources.slug })
              .from(resources)
              .where(
                and(
                  inArray(resources.id, targetResourceIds),
                  isNull(resources.deletedAt)
                )
              )
          : [];

      const dmTemplate =
        keywordCustomDm ||
        (matchedKeyword === null && isDmEvent && action.fallbackDmText
          ? action.fallbackDmText
          : action.dmMessageText);

      const finalDmText = formatDmMessage(
        dmTemplate,
        linkedResources,
        appUrl,
        event.actorUsername
      );

      let publicReplySent = false;
      let dmSent = false;
      let execError: string | null = null;

      try {
        // Optional public comment reply
        if (isCommentEvent && action.publicReplyEnabled && event.commentId) {
          const replyText = pickPublicReply(action.publicReplyTemplates || []);
          if (replyText) {
            if (!isSimulated) {
              await InstagramCommentService.replyPublicly(
                event.commentId,
                replyText,
                accessToken
              );
            }
            publicReplySent = true;
          }
        }

        // Send Private Reply (to comment) or DM (to user)
        const recipient =
          isCommentEvent && event.commentId
            ? { comment_id: event.commentId }
            : event.actorId
              ? { id: event.actorId }
              : null;

        if (recipient) {
          const button =
            action.dmButtonLabel && action.dmButtonUrl
              ? { title: action.dmButtonLabel, url: action.dmButtonUrl }
              : null;

          if (!isSimulated) {
            await InstagramMessagingService.sendMessage({
              igUserId: connection.igUserId,
              accessToken,
              recipient,
              text: finalDmText,
              button,
            });
          }
          dmSent = true;

          // Record outbound message in Inbox if conversation exists
          if (conversationId) {
            await db.insert(messages).values({
              conversationId,
              workspaceId: connection.workspaceId,
              direction: "outbound",
              senderType: "automation",
              text: finalDmText,
              resourceId: linkedResources[0]?.id ?? null,
              isHistorical: false,
            });
          }
        }
      } catch (err) {
        execError = err instanceof Error ? err.message : "Execution failed";
        if (err instanceof MetaApiError && err.isTokenExpired) {
          await db
            .update(instagramConnections)
            .set({ status: "expired", updatedAt: new Date() })
            .where(eq(instagramConnections.id, connection.id));
        }
      }

      await db.insert(automationExecutions).values({
        workspaceId: connection.workspaceId,
        automationId: automation.id,
        webhookEventId,
        triggerType: trigger.triggerType,
        igActorId: event.actorId || "unknown",
        igActorUsername: event.actorUsername ?? null,
        igMediaId: event.mediaId ?? null,
        igCommentId: event.commentId ?? null,
        inputText: event.text ?? null,
        matchedKeyword,
        publicReplySent,
        dmSent,
        status: execError ? "failed" : "success",
        errorMessage: execError,
        isSimulated,
      });

      if (!execError) {
        executedCount += 1;
        await db
          .update(automations)
          .set({
            executionCount: automation.executionCount + 1,
            lastExecutedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(automations.id, automation.id));
      }
    }

    await db
      .update(webhookEvents)
      .set({ status: "processed", processedAt: new Date() })
      .where(eq(webhookEvents.id, webhookEventId));

    if (executedCount > 0) {
      await db.insert(notifications).values({
        workspaceId: connection.workspaceId,
        title: isSimulated
          ? "Simulated Automation Executed"
          : "Automation Triggered",
        body: `Sent ${executedCount} automated response(s) for ${event.eventType} event.`,
        type: "success",
      });
    }

    return { status: "processed", executions: executedCount };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    await db
      .update(webhookEvents)
      .set({
        status: "failed",
        errorMessage: message,
        processedAt: new Date(),
      })
      .where(eq(webhookEvents.id, webhookEventId));

    await db.insert(activityLogs).values({
      workspaceId: (
        await db
          .select({ workspaceId: webhookEvents.workspaceId })
          .from(webhookEvents)
          .where(eq(webhookEvents.id, webhookEventId))
          .limit(1)
      )[0]?.workspaceId ?? "00000000-0000-0000-0000-000000000000",
      action: "webhook.processing_failed",
      entityType: "webhook_event",
      entityId: webhookEventId,
      metadata: { error: message },
    }).catch(() => {});

    return { status: "failed", executions: 0 };
  }
}
