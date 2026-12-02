import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { conversations, instagramConnections, messages } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { InstagramMessagingService } from "@/services/instagram/messaging.service";

const patchSchema = z.object({
  status: z.enum(["open", "pending", "resolved", "assigned"]).optional(),
  humanHandoff: z.boolean().optional(),
  markRead: z.boolean().optional(),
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
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }

    await db
      .update(conversations)
      .set({
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.humanHandoff !== undefined
          ? { humanHandoff: parsed.data.humanHandoff }
          : {}),
        ...(parsed.data.markRead ? { unreadCount: 0 } : {}),
      })
      .where(
        and(
          eq(conversations.id, id),
          eq(conversations.workspaceId, ctx.workspace.id)
        )
      );

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

const replySchema = z.object({
  text: z.string().min(1).max(1000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Message text required" }, { status: 400 });
    }

    const [conv] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.id, id),
          eq(conversations.workspaceId, ctx.workspace.id)
        )
      )
      .limit(1);

    if (!conv) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    const [conn] = await db
      .select()
      .from(instagramConnections)
      .where(eq(instagramConnections.id, conv.connectionId))
      .limit(1);

    if (!conn || conn.status !== "connected") {
      return NextResponse.json(
        { error: "Instagram account is disconnected" },
        { status: 400 }
      );
    }

    let externalMessageId: string | null = null;
    if (!conn.isSimulated) {
      const accessToken = decryptSecret(conn.encryptedAccessToken);
      const res = await InstagramMessagingService.sendMessage({
        igUserId: conn.igUserId,
        accessToken,
        recipient: { id: conv.igParticipantId },
        text: parsed.data.text,
      });
      externalMessageId = res.messageId;
    }

    const [msg] = await db
      .insert(messages)
      .values({
        conversationId: conv.id,
        workspaceId: ctx.workspace.id,
        direction: "outbound",
        senderType: "human",
        text: parsed.data.text,
        externalMessageId,
        isHistorical: false,
      })
      .returning();

    await db
      .update(conversations)
      .set({
        lastMessagePreview: parsed.data.text.slice(0, 140),
        lastMessageAt: new Date(),
        unreadCount: 0,
      })
      .where(eq(conversations.id, conv.id));

    return NextResponse.json({ message: msg, simulated: conn.isSimulated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send reply" },
      { status: 500 }
    );
  }
}
