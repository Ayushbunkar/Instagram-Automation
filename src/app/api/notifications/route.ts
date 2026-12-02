import { NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.workspaceId, ctx.workspace.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    return NextResponse.json({ notifications: rows });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load" }, { status: 500 });
  }
}

export async function PATCH() {
  try {
    const ctx = await requireAuthContext();
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.workspaceId, ctx.workspace.id),
          isNull(notifications.readAt)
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
