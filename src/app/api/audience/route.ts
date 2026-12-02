import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { automationExecutions } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const rows = await db
      .select()
      .from(automationExecutions)
      .where(eq(automationExecutions.workspaceId, ctx.workspace.id))
      .orderBy(desc(automationExecutions.createdAt))
      .limit(200);

    const byActor = new Map<
      string,
      {
        igActorId: string;
        username: string;
        interactions: number;
        lastInteractionAt: Date;
        keywords: string[];
        lastText: string | null;
      }
    >();

    for (const r of rows) {
      const existing = byActor.get(r.igActorId);
      if (existing) {
        existing.interactions += 1;
        if (r.matchedKeyword && !existing.keywords.includes(r.matchedKeyword)) {
          existing.keywords.push(r.matchedKeyword);
        }
      } else {
        byActor.set(r.igActorId, {
          igActorId: r.igActorId,
          username: r.igActorUsername || r.igActorId,
          interactions: 1,
          lastInteractionAt: r.createdAt,
          keywords: r.matchedKeyword ? [r.matchedKeyword] : [],
          lastText: r.inputText,
        });
      }
    }

    return NextResponse.json({
      audience: Array.from(byActor.values()),
      recentInteractions: rows.slice(0, 50),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load audience" },
      { status: 500 }
    );
  }
}
