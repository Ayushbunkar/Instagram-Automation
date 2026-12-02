import { describe, it, expect, beforeAll } from "vitest";
import crypto from "crypto";
import {
  formatDmMessage,
  matchKeywords,
  pickPublicReply,
  shouldIgnoreActor,
} from "@/services/automation/matcher";
import {
  decryptSecret,
  encryptSecret,
  verifyMetaSignature,
} from "@/lib/crypto";
import { InstagramWebhookService } from "@/services/instagram/webhook.service";

beforeAll(() => {
  process.env.ENCRYPTION_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  process.env.META_VERIFY_TOKEN = "test_verify_token";
});

describe("Keyword Matching Engine", () => {
  const rules = [
    { id: "1", keyword: "GUIDE" },
    { id: "2", keyword: "NOTES" },
  ];

  it("matches contains case-insensitively by default", () => {
    const res = matchKeywords("Please send me the guide!", rules, {
      matchMode: "contains",
      logicalOperator: "OR",
      caseSensitive: false,
    });
    expect(res.matched).toBe(true);
    expect(res.matchedRule?.keyword).toBe("GUIDE");
  });

  it("enforces exact match mode", () => {
    const fail = matchKeywords("send GUIDE please", rules, {
      matchMode: "exact",
      logicalOperator: "OR",
      caseSensitive: false,
    });
    expect(fail.matched).toBe(false);

    const pass = matchKeywords("guide", rules, {
      matchMode: "exact",
      logicalOperator: "OR",
      caseSensitive: false,
    });
    expect(pass.matched).toBe(true);
  });

  it("enforces whole_word match mode", () => {
    const fail = matchKeywords("guidester", rules, {
      matchMode: "whole_word",
      logicalOperator: "OR",
      caseSensitive: false,
    });
    expect(fail.matched).toBe(false);

    const pass = matchKeywords("drop the GUIDE link", rules, {
      matchMode: "whole_word",
      logicalOperator: "OR",
      caseSensitive: false,
    });
    expect(pass.matched).toBe(true);
  });

  it("supports AND logical operator across multiple keywords", () => {
    const fail = matchKeywords("send GUIDE", rules, {
      matchMode: "contains",
      logicalOperator: "AND",
      caseSensitive: false,
    });
    expect(fail.matched).toBe(false);

    const pass = matchKeywords("send GUIDE and NOTES", rules, {
      matchMode: "contains",
      logicalOperator: "AND",
      caseSensitive: false,
    });
    expect(pass.matched).toBe(true);
  });
});

describe("Actor Filtering & DM Formatting", () => {
  it("ignores owner comments and excluded usernames", () => {
    expect(
      shouldIgnoreActor({
        actorId: "owner_1",
        ownerIgUserId: "owner_1",
        ownerUsername: "creator",
        ignoreOwnerComments: true,
        excludedUsernames: [],
      })
    ).toBe(true);

    expect(
      shouldIgnoreActor({
        actorUsername: "SpamBot",
        ownerIgUserId: "owner_1",
        ownerUsername: "creator",
        ignoreOwnerComments: true,
        excludedUsernames: ["@spambot"],
      })
    ).toBe(true);
  });

  it("formats DM message with username and tracked resource URLs", () => {
    const msg = formatDmMessage(
      "Hey {{username}}, here is your PDF:",
      [{ name: "Growth Guide", slug: "growth-guide-123" }],
      "https://reelpilot.vercel.app",
      "ayush"
    );
    expect(msg).toContain("Hey @ayush");
    expect(msg).toContain(
      "Growth Guide: https://reelpilot.vercel.app/r/growth-guide-123"
    );
  });

  it("picks a non-empty public reply template", () => {
    expect(pickPublicReply(["  ", "Check your DM!"])).toBe("Check your DM!");
    expect(pickPublicReply([])).toBeNull();
  });
});

describe("Token Encryption & Webhook Security", () => {
  it("encrypts and decrypts access tokens with AES-256-GCM", () => {
    const raw = "IGQVJ_super_secret_token_12345";
    const encrypted = encryptSecret(raw);
    expect(encrypted).not.toContain(raw);
    expect(decryptSecret(encrypted)).toBe(raw);
  });

  it("verifies Meta webhook challenge token", () => {
    const ok = InstagramWebhookService.verifyChallenge({
      mode: "subscribe",
      token: "test_verify_token",
      challenge: "123456",
    });
    expect(ok).toEqual({ valid: true, challenge: "123456" });

    const bad = InstagramWebhookService.verifyChallenge({
      mode: "subscribe",
      token: "wrong",
      challenge: "123456",
    });
    expect(bad.valid).toBe(false);
  });

  it("verifies HMAC-SHA256 X-Hub-Signature-256", () => {
    const body = JSON.stringify({ object: "instagram", entry: [] });
    const secret = "my_app_secret";
    const sig =
      "sha256=" +
      crypto.createHmac("sha256", secret).update(body).digest("hex");

    expect(verifyMetaSignature(body, sig, secret)).toBe(true);
    expect(verifyMetaSignature(body, "sha256=0000", secret)).toBe(false);
  });

  it("normalizes comment and DM webhook payloads with idempotent IDs", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          id: "17841400000",
          time: 1700000000,
          changes: [
            {
              field: "comments",
              value: {
                id: "cmt_999",
                text: "GUIDE",
                from: { id: "user_1", username: "rahul" },
                media: { id: "media_1" },
              },
            },
          ],
          messaging: [
            {
              sender: { id: "user_2" },
              message: { mid: "mid_888", text: "NOTES" },
            },
          ],
        },
      ],
    };

    const events = InstagramWebhookService.normalizePayload(payload);
    expect(events).toHaveLength(2);
    expect(events[0].externalEventId).toBe("ig_comment_cmt_999");
    expect(events[0].eventType).toBe("comments");
    expect(events[1].externalEventId).toBe("ig_msg_mid_888");
    expect(events[1].eventType).toBe("messages");
  });
});
