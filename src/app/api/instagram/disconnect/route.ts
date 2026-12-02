import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, instagramConnections } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

const schema = z.object({
  connectionId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid connectionId" }, { status: 400 });
    }

    await db
      .update(instagramConnections)
      .set({ status: "disconnected", updatedAt: new Date() })
      .where(
        and(
          eq(instagramConnections.id, parsed.data.connectionId),
          eq(instagramConnections.workspaceId, ctx.workspace.id)
        )
      );

    await db.insert(activityLogs).values({
      workspaceId: ctx.workspace.id,
      userId: ctx.user.id,
      action: "instagram.disconnected",
      entityType: "instagram_connection",
      entityId: parsed.data.connectionId,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Disconnect failed" }, { status: 500 });
  }
}
