import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { instagramConnections } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";
import { InstagramAuthService } from "@/services/instagram/auth.service";

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const rows = await db
      .select({
        id: instagramConnections.id,
        igUserId: instagramConnections.igUserId,
        username: instagramConnections.username,
        name: instagramConnections.name,
        accountType: instagramConnections.accountType,
        profilePictureUrl: instagramConnections.profilePictureUrl,
        tokenExpiresAt: instagramConnections.tokenExpiresAt,
        permissions: instagramConnections.permissions,
        status: instagramConnections.status,
        isSimulated: instagramConnections.isSimulated,
        lastSyncedAt: instagramConnections.lastSyncedAt,
        createdAt: instagramConnections.createdAt,
      })
      .from(instagramConnections)
      .where(eq(instagramConnections.workspaceId, ctx.workspace.id));

    return NextResponse.json({
      accounts: rows,
      metaConfigured: InstagramAuthService.isConfigured(),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load Instagram accounts" },
      { status: 500 }
    );
  }
}
