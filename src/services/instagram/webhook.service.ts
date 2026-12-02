import { sha256, verifyMetaSignature } from "@/lib/crypto";
import type { NormalizedWebhookEvent } from "./types";

export class InstagramWebhookService {
  static verifyChallenge(params: {
    mode: string | null;
    token: string | null;
    challenge: string | null;
  }): { valid: boolean; challenge?: string } {
    const expectedToken = process.env.META_VERIFY_TOKEN;
    if (!expectedToken) {
      return { valid: false };
    }
    if (params.mode === "subscribe" && params.token === expectedToken && params.challenge) {
      return { valid: true, challenge: params.challenge };
    }
    return { valid: false };
  }

  static verifySignature(rawBody: string, signatureHeader: string | null): boolean {
    const appSecret = process.env.META_APP_SECRET;
    if (!appSecret) {
      // If META_APP_SECRET is not configured yet, only allow in explicit non-production dev/simulation
      return process.env.NODE_ENV !== "production";
    }
    return verifyMetaSignature(rawBody, signatureHeader, appSecret);
  }

  /**
   * Parses Meta Instagram webhook payloads (both `changes` for comments and `messaging` for DMs)
   * into normalized events with deterministic idempotency keys.
   */
  static normalizePayload(payload: Record<string, unknown>): NormalizedWebhookEvent[] {
    const events: NormalizedWebhookEvent[] = [];
    const entries = Array.isArray(payload.entry) ? payload.entry : [];

    for (const rawEntry of entries) {
      const entry = rawEntry as Record<string, unknown>;
      const igUserId = String(entry.id || "");
      const entryTime = String(entry.time || Date.now());

      // 1. Comment events via `entry[].changes[]`
      if (Array.isArray(entry.changes)) {
        for (const rawChange of entry.changes) {
          const change = rawChange as Record<string, unknown>;
          const field = String(change.field || "unknown");
          const value = (change.value || {}) as Record<string, unknown>;

          if (field === "comments") {
            const commentId = String(value.id || "");
            const from = (value.from || {}) as Record<string, unknown>;
            const media = (value.media || {}) as Record<string, unknown>;
            const externalEventId = commentId
              ? `ig_comment_${commentId}`
              : `ig_change_${sha256(JSON.stringify({ igUserId, entryTime, change }))}`;

            events.push({
              externalEventId,
              igUserId,
              eventType: "comments",
              actorId: from.id ? String(from.id) : undefined,
              actorUsername: from.username ? String(from.username) : undefined,
              mediaId: media.id ? String(media.id) : undefined,
              commentId: commentId || undefined,
              parentCommentId: value.parent_id ? String(value.parent_id) : undefined,
              text: value.text ? String(value.text) : "",
              rawPayload: change,
            });
          } else {
            events.push({
              externalEventId: `ig_other_${sha256(JSON.stringify({ igUserId, entryTime, change }))}`,
              igUserId,
              eventType: "unknown",
              rawPayload: change,
            });
          }
        }
      }

      // 2. Direct Message events via `entry[].messaging[]`
      if (Array.isArray(entry.messaging)) {
        for (const rawMsg of entry.messaging) {
          const msgEvent = rawMsg as Record<string, unknown>;
          const sender = (msgEvent.sender || {}) as Record<string, unknown>;
          const message = (msgEvent.message || {}) as Record<string, unknown>;
          const mid = message.mid ? String(message.mid) : "";
          const isEcho = Boolean(message.is_echo);

          // Ignore non-text delivery/read receipts
          if (!message.mid && !message.text) {
            continue;
          }

          const externalEventId = mid
            ? `ig_msg_${mid}`
            : `ig_msg_${sha256(JSON.stringify({ igUserId, entryTime, msgEvent }))}`;

          events.push({
            externalEventId,
            igUserId,
            eventType: isEcho ? "message_echoes" : "messages",
            actorId: sender.id ? String(sender.id) : undefined,
            messageId: mid || undefined,
            text: message.text ? String(message.text) : "",
            rawPayload: msgEvent,
          });
        }
      }
    }

    return events;
  }
}
