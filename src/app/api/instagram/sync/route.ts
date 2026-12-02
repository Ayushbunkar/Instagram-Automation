import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { instagramConnections, instagramMedia } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { InstagramMediaService } from "@/services/instagram/media.service";
import { MetaApiError } from "@/services/instagram/types";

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

    const [conn] = await db
      .select()
      .from(instagramConnections)
      .where(
        and(
          eq(instagramConnections.id, parsed.data.connectionId),
          eq(instagramConnections.workspaceId, ctx.workspace.id)
        )
      )
      .limit(1);

    if (!conn || conn.status !== "connected") {
      return NextResponse.json(
        { error: "Instagram account is not connected" },
        { status: 400 }
      );
    }

    if (conn.isSimulated) {
      await db
        .update(instagramConnections)
        .set({ lastSyncedAt: new Date(), updatedAt: new Date() })
        .where(eq(instagramConnections.id, conn.id));
      return NextResponse.json({ synced: 0, simulated: true });
    }

    const accessToken = decryptSecret(conn.encryptedAccessToken);
    const mediaItems = await InstagramMediaService.fetchMedia(
      accessToken,
      conn.igUserId
    );

    for (const item of mediaItems) {
      await db
        .insert(instagramMedia)
        .values({
          workspaceId: ctx.workspace.id,
          connectionId: conn.id,
          igMediaId: item.id,
          mediaType: item.media_type,
          mediaProductType: item.media_product_type ?? null,
          caption: item.caption ?? null,
          mediaUrl: item.media_url ?? null,
          thumbnailUrl: item.thumbnail_url ?? item.media_url ?? null,
          permalink: item.permalink ?? null,
          commentsCount: item.comments_count ?? 0,
          likeCount: item.like_count ?? 0,
          publishedAt: item.timestamp ? new Date(item.timestamp) : null,
          syncedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [instagramMedia.connectionId, instagramMedia.igMediaId],
          set: {
            caption: item.caption ?? null,
            mediaUrl: item.media_url ?? null,
            thumbnailUrl: item.thumbnail_url ?? item.media_url ?? null,
            commentsCount: item.comments_count ?? 0,
            likeCount: item.like_count ?? 0,
            syncedAt: new Date(),
          },
        });
    }

    await db
      .update(instagramConnections)
      .set({ lastSyncedAt: new Date(), updatedAt: new Date() })
      .where(eq(instagramConnections.id, conn.id));

    return NextResponse.json({ synced: mediaItems.length, simulated: false });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err instanceof MetaApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Sync failed" }, { status: 500 });
  }
}
