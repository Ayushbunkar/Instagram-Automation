import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  instagramConnections,
  instagramMedia,
  notifications,
  oauthStates,
} from "@/db/schema";
import { encryptSecret } from "@/lib/crypto";
import { InstagramAccountService } from "@/services/instagram/account.service";
import {
  INSTAGRAM_LOGIN_SCOPES,
  InstagramAuthService,
} from "@/services/instagram/auth.service";
import { InstagramMediaService } from "@/services/instagram/media.service";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const errorParam = req.nextUrl.searchParams.get("error");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;

  if (errorParam || !code || !state) {
    return NextResponse.redirect(
      `${baseUrl}/dashboard/integrations?error=${encodeURIComponent(errorParam || "oauth_cancelled")}`
    );
  }

  try {
    const [stateRow] = await db
      .select()
      .from(oauthStates)
      .where(
        and(eq(oauthStates.state, state), gt(oauthStates.expiresAt, new Date()))
      )
      .limit(1);

    if (!stateRow) {
      return NextResponse.redirect(
        `${baseUrl}/dashboard/integrations?error=invalid_or_expired_state`
      );
    }

    await db.delete(oauthStates).where(eq(oauthStates.id, stateRow.id));

    // 1. Exchange code for token
    const shortToken = await InstagramAuthService.exchangeCodeForToken(code);

    // 2. Exchange for long-lived token (or keep SUAT)
    const longToken = await InstagramAuthService.exchangeForLongLivedToken(
      shortToken.accessToken
    );

    // 3. Fetch linked Instagram Business/Creator profile
    const { profile, effectiveToken } = await InstagramAccountService.getProfile(
      longToken.accessToken
    );

    const tokenExpiresAt = new Date(Date.now() + longToken.expiresIn * 1000);
    const encryptedAccessToken = encryptSecret(effectiveToken);

    // 4. Upsert connection
    const [existing] = await db
      .select()
      .from(instagramConnections)
      .where(
        and(
          eq(instagramConnections.workspaceId, stateRow.workspaceId),
          eq(instagramConnections.igUserId, profile.id)
        )
      )
      .limit(1);

    let connectionId: string;
    if (existing) {
      await db
        .update(instagramConnections)
        .set({
          username: profile.username,
          name: profile.name ?? null,
          accountType: profile.account_type || "BUSINESS",
          profilePictureUrl: profile.profile_picture_url ?? null,
          encryptedAccessToken,
          tokenExpiresAt,
          permissions: INSTAGRAM_LOGIN_SCOPES,
          status: "connected",
          isSimulated: false,
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(instagramConnections.id, existing.id));
      connectionId = existing.id;
    } else {
      const [inserted] = await db
        .insert(instagramConnections)
        .values({
          workspaceId: stateRow.workspaceId,
          igUserId: profile.id,
          username: profile.username,
          name: profile.name ?? null,
          accountType: profile.account_type || "BUSINESS",
          profilePictureUrl: profile.profile_picture_url ?? null,
          encryptedAccessToken,
          tokenExpiresAt,
          permissions: INSTAGRAM_LOGIN_SCOPES,
          status: "connected",
          isSimulated: false,
          lastSyncedAt: new Date(),
        })
        .returning({ id: instagramConnections.id });
      connectionId = inserted.id;
    }

    // 5. Subscribe webhooks & initial media sync (best effort, non-fatal)
    await InstagramAccountService.subscribeAppWebhooks(
      profile.id,
      effectiveToken
    ).catch((e) => console.warn("Webhook subscription warning:", e));

    try {
      const mediaItems = await InstagramMediaService.fetchMedia(
        effectiveToken,
        profile.id
      );
      for (const item of mediaItems) {
        await db
          .insert(instagramMedia)
          .values({
            workspaceId: stateRow.workspaceId,
            connectionId,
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
    } catch (syncErr) {
      console.warn("Initial media sync warning:", syncErr);
    }

    await db.insert(activityLogs).values({
      workspaceId: stateRow.workspaceId,
      userId: stateRow.userId,
      action: "instagram.connected",
      entityType: "instagram_connection",
      entityId: connectionId,
      metadata: { username: profile.username, igUserId: profile.id },
    });

    await db.insert(notifications).values({
      workspaceId: stateRow.workspaceId,
      title: "Instagram Connected",
      body: `@${profile.username} is now connected to ReelPilot.`,
      type: "success",
    });

    return NextResponse.redirect(
      `${baseUrl}${stateRow.redirectAfter}?connected=1`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "OAuth callback failed";
    return NextResponse.redirect(
      `${baseUrl}/dashboard/integrations?error=${encodeURIComponent(msg)}`
    );
  }
}
