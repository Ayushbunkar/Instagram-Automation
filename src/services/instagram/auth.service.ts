import { MetaApiError, type MetaApiErrorPayload } from "./types";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

export const INSTAGRAM_LOGIN_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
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
    const uri =
      process.env.META_REDIRECT_URI ||
      `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/instagram/oauth/callback`;
    return uri;
  }

  static isConfigured(): boolean {
    return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
  }

  /**
   * Generates the official Instagram Business Login OAuth authorization URL.
   */
  static getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      enable_fb_login: "0",
      force_authentication: "1",
      client_id: this.getAppId(),
      redirect_uri: this.getRedirectUri(),
      response_type: "code",
      scope: INSTAGRAM_LOGIN_SCOPES.join(","),
      state,
    });
    return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
  }

  /**
   * Exchanges an authorization code for a short-lived Instagram User access token.
   */
  static async exchangeCodeForToken(code: string): Promise<{
    accessToken: string;
    userId: string;
  }> {
    const body = new URLSearchParams({
      client_id: this.getAppId(),
      client_secret: this.getAppSecret(),
      grant_type: "authorization_code",
      redirect_uri: this.getRedirectUri(),
      code,
    });

    const res = await fetch("https://api.instagram.com/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    const data = await res.json();
    if (!res.ok || data.error_message || data.error) {
      throw new MetaApiError(
        data.error_message || data.error?.message || "Failed to exchange OAuth code",
        res.status,
        data.error?.code
      );
    }

    return {
      accessToken: data.access_token,
      userId: String(data.user_id),
    };
  }

  /**
   * Exchanges a short-lived Instagram token for a 60-day long-lived token.
   */
  static async exchangeForLongLivedToken(shortLivedToken: string): Promise<{
    accessToken: string;
    expiresIn: number;
  }> {
    const params = new URLSearchParams({
      grant_type: "ig_exchange_token",
      client_secret: this.getAppSecret(),
      access_token: shortLivedToken,
    });

    const res = await fetch(
      `https://graph.instagram.com/access_token?${params.toString()}`
    );
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    } & MetaApiErrorPayload;

    if (!res.ok || !data.access_token) {
      throw new MetaApiError(
        data.error?.message || "Failed to exchange for long-lived token",
        res.status,
        data.error?.code
      );
    }

    return {
      accessToken: data.access_token,
      expiresIn: data.expires_in ?? 5184000, // 60 days default
    };
  }

  /**
   * Refreshes an existing long-lived Instagram access token.
   */
  static async refreshLongLivedToken(accessToken: string): Promise<{
    accessToken: string;
    expiresIn: number;
  }> {
    const params = new URLSearchParams({
      grant_type: "ig_refresh_token",
      access_token: accessToken,
    });

    const res = await fetch(
      `https://graph.instagram.com/${GRAPH_VERSION}/refresh_access_token?${params.toString()}`
    );
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    } & MetaApiErrorPayload;

    if (!res.ok || !data.access_token) {
      throw new MetaApiError(
        data.error?.message || "Failed to refresh access token",
        res.status,
        data.error?.code
      );
    }

    return {
      accessToken: data.access_token,
      expiresIn: data.expires_in ?? 5184000,
    };
  }
}
