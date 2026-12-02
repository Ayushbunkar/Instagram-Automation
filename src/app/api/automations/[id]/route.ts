import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  automationActions,
  automationKeywords,
  automations,
  automationTriggers,
} from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext();
    const { id } = await context.params;

    const [auto] = await db
      .select()
      .from(automations)
      .where(
        and(
          eq(automations.id, id),
          eq(automations.workspaceId, ctx.workspace.id),
          isNull(automations.deletedAt)
        )
      )
      .limit(1);

    if (!auto) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const [trigger] = await db
      .select()
      .from(automationTriggers)
      .where(eq(automationTriggers.automationId, auto.id))
      .limit(1);

    const [action] = await db
      .select()
      .from(automationActions)
      .where(eq(automationActions.automationId, auto.id))
      .limit(1);

    const keywords = await db
      .select()
      .from(automationKeywords)
      .where(eq(automationKeywords.automationId, auto.id));

    return NextResponse.json({
      automation: { ...auto, trigger, action, keywords },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load" }, { status: 500 });
  }
}

const patchSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  status: z.enum(["draft", "active", "paused", "archived"]).optional(),
  triggerType: z
    .enum(["any_comment", "keyword_comment", "dm_keyword", "multi_trigger"])
    .optional(),
  matchMode: z.enum(["exact", "contains", "whole_word"]).optional(),
  logicalOperator: z.enum(["OR", "AND"]).optional(),
  caseSensitive: z.boolean().optional(),
  firstTimeCommenterOnly: z.boolean().optional(),
  ignoreOwnerComments: z.boolean().optional(),
  excludedUsernames: z.array(z.string()).optional(),
  keywords: z
    .array(
      z.object({
        keyword: z.string().min(1),
        resourceId: z.string().uuid().nullable().optional(),
        customDmText: z.string().nullable().optional(),
      })
    )
    .optional(),
  publicReplyEnabled: z.boolean().optional(),
  publicReplyTemplates: z.array(z.string()).optional(),
  dmMessageText: z.string().min(1).optional(),
  dmButtonLabel: z.string().nullable().optional(),
  dmButtonUrl: z.string().nullable().optional(),
  resourceIds: z.array(z.string().uuid()).optional(),
  fallbackDmText: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(automations)
      .where(
        and(
          eq(automations.id, id),
          eq(automations.workspaceId, ctx.workspace.id),
          isNull(automations.deletedAt)
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const d = parsed.data;
    await db.transaction(async (tx) => {
      await tx
        .update(automations)
        .set({
          ...(d.name !== undefined ? { name: d.name } : {}),
          ...(d.status !== undefined ? { status: d.status } : {}),
          updatedAt: new Date(),
        })
        .where(eq(automations.id, id));

      if (
        d.triggerType !== undefined ||
        d.matchMode !== undefined ||
        d.logicalOperator !== undefined ||
        d.caseSensitive !== undefined ||
        d.firstTimeCommenterOnly !== undefined ||
        d.ignoreOwnerComments !== undefined ||
        d.excludedUsernames !== undefined
      ) {
        await tx
          .update(automationTriggers)
          .set({
            ...(d.triggerType !== undefined ? { triggerType: d.triggerType } : {}),
            ...(d.matchMode !== undefined ? { matchMode: d.matchMode } : {}),
            ...(d.logicalOperator !== undefined ? { logicalOperator: d.logicalOperator } : {}),
            ...(d.caseSensitive !== undefined ? { caseSensitive: d.caseSensitive } : {}),
            ...(d.firstTimeCommenterOnly !== undefined
              ? { firstTimeCommenterOnly: d.firstTimeCommenterOnly }
              : {}),
            ...(d.ignoreOwnerComments !== undefined
              ? { ignoreOwnerComments: d.ignoreOwnerComments }
              : {}),
            ...(d.excludedUsernames !== undefined
              ? { excludedUsernames: d.excludedUsernames }
              : {}),
          })
          .where(eq(automationTriggers.automationId, id));
      }

      if (d.keywords !== undefined) {
        await tx
          .delete(automationKeywords)
          .where(eq(automationKeywords.automationId, id));
        if (d.keywords.length > 0) {
          await tx.insert(automationKeywords).values(
            d.keywords.map((k) => ({
              automationId: id,
              keyword: k.keyword.trim(),
              resourceId: k.resourceId ?? null,
              customDmText: k.customDmText ?? null,
            }))
          );
        }
      }

      if (
        d.publicReplyEnabled !== undefined ||
        d.publicReplyTemplates !== undefined ||
        d.dmMessageText !== undefined ||
        d.dmButtonLabel !== undefined ||
        d.dmButtonUrl !== undefined ||
        d.resourceIds !== undefined ||
        d.fallbackDmText !== undefined
      ) {
        await tx
          .update(automationActions)
          .set({
            ...(d.publicReplyEnabled !== undefined
              ? { publicReplyEnabled: d.publicReplyEnabled }
              : {}),
            ...(d.publicReplyTemplates !== undefined
              ? { publicReplyTemplates: d.publicReplyTemplates }
              : {}),
            ...(d.dmMessageText !== undefined ? { dmMessageText: d.dmMessageText } : {}),
            ...(d.dmButtonLabel !== undefined ? { dmButtonLabel: d.dmButtonLabel } : {}),
            ...(d.dmButtonUrl !== undefined ? { dmButtonUrl: d.dmButtonUrl } : {}),
            ...(d.resourceIds !== undefined ? { resourceIds: d.resourceIds } : {}),
            ...(d.fallbackDmText !== undefined ? { fallbackDmText: d.fallbackDmText } : {}),
          })
          .where(eq(automationActions.automationId, id));
      }

      await tx.insert(activityLogs).values({
        workspaceId: ctx.workspace.id,
        userId: ctx.user.id,
        action: "automation.updated",
        entityType: "automation",
        entityId: id,
        metadata: { status: d.status ?? existing.status },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext();
    const { id } = await context.params;

    await db
      .update(automations)
      .set({ deletedAt: new Date(), status: "archived" })
      .where(
        and(
          eq(automations.id, id),
          eq(automations.workspaceId, ctx.workspace.id)
        )
      );

    await db.insert(activityLogs).values({
      workspaceId: ctx.workspace.id,
      userId: ctx.user.id,
      action: "automation.deleted",
      entityType: "automation",
      entityId: id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
