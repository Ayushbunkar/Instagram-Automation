import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, webhookEvents } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const [logs, events] = await Promise.all([
      db
        .select()
        .from(activityLogs)
        .where(eq(activityLogs.workspaceId, ctx.workspace.id))
        .orderBy(desc(activityLogs.createdAt))
        .limit(100),
      db
        .select()
        .from(webhookEvents)
        .where(eq(webhookEvents.workspaceId, ctx.workspace.id))
        .orderBy(desc(webhookEvents.createdAt))
        .limit(100),
    ]);

    return NextResponse.json({ activityLogs: logs, webhookEvents: events });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load logs" },
      { status: 500 }
    );
  }
}
