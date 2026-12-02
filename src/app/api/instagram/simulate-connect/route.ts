import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  instagramConnections,
  instagramMedia,
} from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";

const schema = z.object({
  username: z.string().min(2).max(40).default("reelpilot_demo"),
});

/**
 * Explicit Simulation / Test Mode connection for testing ReelPilot flows
 * before Meta App Review or live OAuth credentials are configured.
 */
export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    const username = parsed.success
      ? parsed.data.username.replace(/^@/, "")
      : "reelpilot_demo";

    const igUserId = `sim_${ctx.workspace.id.slice(0, 8)}`;

    const [existing] = await db
      .select()
      .from(instagramConnections)
      .where(
        and(
          eq(instagramConnections.workspaceId, ctx.workspace.id),
          eq(instagramConnections.igUserId, igUserId)
        )
      )
      .limit(1);

    let connectionId: string;
    if (existing) {
      await db
        .update(instagramConnections)
        .set({
          username,
          status: "connected",
          isSimulated: true,
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(instagramConnections.id, existing.id));
      connectionId = existing.id;
    } else {
      const [inserted] = await db
        .insert(instagramConnections)
        .values({
          workspaceId: ctx.workspace.id,
          igUserId,
          username,
          name: `${username} (Simulation)`,
          accountType: "MEDIA_CREATOR",
          encryptedAccessToken: encryptSecret("simulated_test_token"),
          tokenExpiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
          permissions: [
            "instagram_business_basic",
            "instagram_business_manage_comments",
            "instagram_business_manage_messages",
          ],
          status: "connected",
          isSimulated: true,
          lastSyncedAt: new Date(),
        })
        .returning({ id: instagramConnections.id });
      connectionId = inserted.id;
    }

    const sampleReels = [
      {
        igMediaId: `sim_reel_1_${ctx.workspace.id.slice(0, 6)}`,
        mediaType: "REELS",
        mediaProductType: "REELS",
        caption: "Comment GUIDE to get my complete Instagram Automation PDF!",
        commentsCount: 42,
        likeCount: 890,
      },
      {
        igMediaId: `sim_reel_2_${ctx.workspace.id.slice(0, 6)}`,
        mediaType: "REELS",
        mediaProductType: "REELS",
        caption: "Comment NOTES for the Next.js + Drizzle architecture breakdown",
        commentsCount: 19,
        likeCount: 412,
      },
      {
        igMediaId: `sim_post_3_${ctx.workspace.id.slice(0, 6)}`,
        mediaType: "CAROUSEL_ALBUM",
        mediaProductType: "FEED",
        caption: "5 workflows every creator should automate in 2026",
        commentsCount: 8,
        likeCount: 230,
      },
    ];

    for (const item of sampleReels) {
      await db
        .insert(instagramMedia)
        .values({
          workspaceId: ctx.workspace.id,
          connectionId,
          igMediaId: item.igMediaId,
          mediaType: item.mediaType,
          mediaProductType: item.mediaProductType,
          caption: item.caption,
          permalink: "https://instagram.com",
          commentsCount: item.commentsCount,
          likeCount: item.likeCount,
          publishedAt: new Date(Date.now() - 86400_000),
          syncedAt: new Date(),
        })
        .onConflictDoNothing();
    }

    await db.insert(activityLogs).values({
      workspaceId: ctx.workspace.id,
      userId: ctx.user.id,
      action: "instagram.simulated_connected",
      entityType: "instagram_connection",
      entityId: connectionId,
      metadata: { username, isSimulated: true },
    });

    return NextResponse.json({ connectionId, username, isSimulated: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to create simulation connection" },
      { status: 500 }
    );
  }
}
