import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const statusFilter = req.nextUrl.searchParams.get("status");
    const conversationId = req.nextUrl.searchParams.get("conversationId");

    const conditions = [eq(conversations.workspaceId, ctx.workspace.id)];
    if (statusFilter && statusFilter !== "all") {
      conditions.push(eq(conversations.status, statusFilter));
    }

    const convRows = await db
      .select()
      .from(conversations)
      .where(and(...conditions))
      .orderBy(desc(conversations.lastMessageAt));

    let activeMessages: typeof messages.$inferSelect[] = [];
    const targetId = conversationId || convRows[0]?.id;

    if (targetId) {
      activeMessages = await db
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.conversationId, targetId),
            eq(messages.workspaceId, ctx.workspace.id)
          )
        )
        .orderBy(asc(messages.createdAt));
    }

    return NextResponse.json({
      conversations: convRows,
      activeConversationId: targetId ?? null,
      messages: activeMessages,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load inbox" },
      { status: 500 }
    );
  }
}
