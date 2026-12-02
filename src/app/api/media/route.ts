import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, isNull } from "drizzle-orm";
import { db } from "@/db";
import { automations, instagramMedia } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const filter = req.nextUrl.searchParams.get("filter") || "all";
    const search = req.nextUrl.searchParams.get("q")?.trim() || "";

    const conditions = [eq(instagramMedia.workspaceId, ctx.workspace.id)];
    if (search) {
      conditions.push(ilike(instagramMedia.caption, `%${search}%`));
    }
    if (filter === "reels") {
      conditions.push(eq(instagramMedia.mediaProductType, "REELS"));
    } else if (filter === "posts") {
      conditions.push(eq(instagramMedia.mediaProductType, "FEED"));
    }

    const mediaRows = await db
      .select()
      .from(instagramMedia)
      .where(and(...conditions))
      .orderBy(desc(instagramMedia.publishedAt));

    const autoRows = await db
      .select({
        id: automations.id,
        mediaId: automations.mediaId,
        igMediaId: automations.igMediaId,
        name: automations.name,
        status: automations.status,
      })
      .from(automations)
      .where(
        and(
          eq(automations.workspaceId, ctx.workspace.id),
          isNull(automations.deletedAt)
        )
      );

    const enriched = mediaRows
      .map((m) => {
        const linked = autoRows.filter(
          (a) => a.mediaId === m.id || a.igMediaId === m.igMediaId
        );
        return {
          ...m,
          automations: linked,
          hasActiveAutomation: linked.some((a) => a.status === "active"),
        };
      })
      .filter((m) => {
        if (filter === "active") return m.hasActiveAutomation;
        if (filter === "none") return m.automations.length === 0;
        return true;
      });

    return NextResponse.json({ media: enriched });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to fetch Instagram content" },
      { status: 500 }
    );
  }
}
