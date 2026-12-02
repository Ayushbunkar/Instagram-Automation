import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { oauthStates } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { InstagramAuthService } from "@/services/instagram/auth.service";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();

    if (!InstagramAuthService.isConfigured()) {
      return NextResponse.json(
        {
          error:
            "META_APP_ID and META_APP_SECRET are not configured in environment variables.",
          code: "META_NOT_CONFIGURED",
        },
        { status: 400 }
      );
    }

    const redirectAfter =
      req.nextUrl.searchParams.get("redirectAfter") || "/dashboard/integrations";
    const state = randomToken(24);

    await db.insert(oauthStates).values({
      workspaceId: ctx.workspace.id,
      userId: ctx.user.id,
      state,
      redirectAfter,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const authUrl = InstagramAuthService.getAuthorizationUrl(state);
    return NextResponse.json({ url: authUrl });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to initiate Instagram OAuth" },
      { status: 500 }
    );
  }
}
