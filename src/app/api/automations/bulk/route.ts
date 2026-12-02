import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { automations } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

const bulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
  action: z.enum(["activate", "pause", "delete"]),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid bulk request" }, { status: 400 });
    }

    const { ids, action } = parsed.data;
    const whereClause = and(
      eq(automations.workspaceId, ctx.workspace.id),
      inArray(automations.id, ids)
    );

    if (action === "activate") {
      await db
        .update(automations)
        .set({ status: "active", updatedAt: new Date() })
        .where(whereClause);
    } else if (action === "pause") {
      await db
        .update(automations)
        .set({ status: "paused", updatedAt: new Date() })
        .where(whereClause);
    } else if (action === "delete") {
      await db
        .update(automations)
        .set({ status: "archived", deletedAt: new Date() })
        .where(whereClause);
    }

    return NextResponse.json({ ok: true, count: ids.length });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Bulk action failed" }, { status: 500 });
  }
}
