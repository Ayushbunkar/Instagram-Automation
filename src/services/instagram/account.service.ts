import {
  MetaApiError,
  type InstagramProfile,
  type MetaApiErrorPayload,
} from "./types";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

export class InstagramAccountService {
  /**
   * Fetches the authenticated Instagram Professional account profile.
   */
  static async getProfile(accessToken: string): Promise<InstagramProfile> {
    const fields = [
      "id",
      "user_id",
      "username",
      "name",
      "account_type",
      "profile_picture_url",
    ].join(",");

    const res = await fetch(
      `https://graph.instagram.com/${GRAPH_VERSION}/me?fields=${fields}&access_token=${encodeURIComponent(accessToken)}`
    );

    const data = (await res.json()) as InstagramProfile & MetaApiErrorPayload;
    if (!res.ok || data.error) {
      throw new MetaApiError(
        data.error?.message || "Failed to fetch Instagram profile",
        res.status,
        data.error?.code
      );
    }

    return {
      id: data.user_id || data.id,
      user_id: data.user_id,
      username: data.username,
      name: data.name,
      account_type: data.account_type || "BUSINESS",
      profile_picture_url: data.profile_picture_url,
    };
  }

  /**
   * Subscribes the connected Instagram account to app webhooks (comments, messages).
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
      `https://graph.instagram.com/${GRAPH_VERSION}/${encodeURIComponent(igUserId)}/subscribed_apps?${params.toString()}`,
      { method: "POST" }
    );

    const data = (await res.json()) as { success?: boolean } & MetaApiErrorPayload;
    if (!res.ok || data.error) {
      throw new MetaApiError(
        data.error?.message || "Failed to subscribe to Instagram webhooks",
        res.status,
        data.error?.code
      );
    }

    return { success: Boolean(data.success) };
  }
}
