import { MetaApiError, type MetaApiErrorPayload } from "./types";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

export const INSTAGRAM_LOGIN_SCOPES = [
  "instagram_basic",
  "instagram_manage_comments",
  "instagram_manage_messages",
  "pages_show_list",
  "pages_read_engagement",
];

export class InstagramAuthService {
  private static getAppId(): string {
    const id = process.env.META_APP_ID;
    if (!id) throw new Error("META_APP_ID is not configured");
    return id;
  }

  private static getAppSecret(): string {
    const secret = process.env.META_APP_SECRET;
    if (!secret) throw new Error("META_APP_SECRET is not configured");
    return secret;
  }

  private static getRedirectUri(): string {
    return (
      process.env.META_REDIRECT_URI ||
      `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/instagram/oauth/callback`
    );
  }

  private static getConfigId(): string {
    return process.env.META_CONFIG_ID || "4962455390746640";
  }

  static isConfigured(): boolean {
    return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
  }

  /**
   * Generates the Meta Unified Login (Facebook Login for Business) OAuth URL.
   */
  static getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.getAppId(),
      config_id: this.getConfigId(),
      display: "popup",
      override_default_response_type: "true",
      redirect_uri: this.getRedirectUri(),
      response_type: "code",
      state,
      prompt: "login",
    });
    return `https://www.facebook.com/dialog/oauth?${params.toString()}`;
  }

  /**
   * Exchanges an authorization code for a Meta Unified Login access token.
   */
  static async exchangeCodeForToken(code: string): Promise<{
    accessToken: string;
    expiresIn: number;
  }> {
    const params = new URLSearchParams({
      client_id: this.getAppId(),
      client_secret: this.getAppSecret(),
      redirect_uri: this.getRedirectUri(),
      code,
    });

    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token?${params.toString()}`
    );

    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    } & MetaApiErrorPayload;

    if (!res.ok || data.error || !data.access_token) {
      throw new MetaApiError(
        data.error?.message || "Failed to exchange OAuth code",
        res.status,
        data.error?.code
      );
    }

    return {
      accessToken: data.access_token,
      expiresIn: data.expires_in ?? 5184000,
    };
  }

  /**
   * Exchanges a short-lived token for a 60-day long-lived Meta token when applicable.
   */
  static async exchangeForLongLivedToken(shortLivedToken: string): Promise<{
    accessToken: string;
    expiresIn: number;
  }> {
    const params = new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: this.getAppId(),
      client_secret: this.getAppSecret(),
      fb_exchange_token: shortLivedToken,
    });

    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token?${params.toString()}`
    );
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    } & MetaApiErrorPayload;

    if (!res.ok || !data.access_token) {
      // System-user access tokens (SUAT) from Unified Login never expire and don't need exchange
      return { accessToken: shortLivedToken, expiresIn: 5184000 };
    }

    return {
      accessToken: data.access_token,
      expiresIn: data.expires_in ?? 5184000,
    };
  }
}
