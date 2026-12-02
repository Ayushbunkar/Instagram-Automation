import {
  MetaApiError,
  type InstagramProfile,
  type MetaApiErrorPayload,
} from "./types";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

export class InstagramAccountService {
  /**
   * Resolves the connected Instagram Business/Creator account from a Meta Unified Login token
   * via Facebook Pages (`me/accounts?fields=...,instagram_business_account{...}`).
   */
  static async getProfile(accessToken: string): Promise<{
    profile: InstagramProfile;
    effectiveToken: string;
  }> {
    const fields =
      "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}";

    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/me/accounts?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(accessToken)}`
    );

    const data = (await res.json()) as {
      data?: Array<{
        id: string;
        name: string;
        access_token?: string;
        instagram_business_account?: {
          id: string;
          username?: string;
          name?: string;
          profile_picture_url?: string;
        };
      }>;
    } & MetaApiErrorPayload;

    if (!res.ok || data.error) {
      throw new MetaApiError(
        data.error?.message || "Failed to fetch Facebook Pages & Instagram account",
        res.status,
        data.error?.code
      );
    }

    const pageWithIg = data.data?.find((p) => p.instagram_business_account?.id);
    if (!pageWithIg?.instagram_business_account) {
      throw new MetaApiError(
        "No Instagram Professional account linked to your Facebook Page was found. Please link your Instagram account to a Facebook Page and grant access.",
        400
      );
    }

    const ig = pageWithIg.instagram_business_account;
    return {
      profile: {
        id: ig.id,
        username: ig.username || pageWithIg.name,
        name: ig.name || pageWithIg.name,
        account_type: "BUSINESS",
        profile_picture_url: ig.profile_picture_url,
      },
      effectiveToken: pageWithIg.access_token || accessToken,
    };
  }

  /**
   * Subscribes the connected Page/IG account to app webhooks (comments, messages).
   */
  static async subscribeAppWebhooks(
    igUserId: string,
    accessToken: string
  ): Promise<{ success: boolean }> {
    const params = new URLSearchParams({
      subscribed_fields: "comments,messages",
      access_token: accessToken,
    });

    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(igUserId)}/subscribed_apps?${params.toString()}`,
      { method: "POST" }
    );

    const data = (await res.json()) as { success?: boolean } & MetaApiErrorPayload;
    if (!res.ok || data.error) {
      return { success: false };
    }

    return { success: Boolean(data.success) };
  }
}
