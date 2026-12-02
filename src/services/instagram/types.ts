export interface MetaApiErrorPayload {
  error?: {
    message: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    fbtrace_id?: string;
  };
}

export class MetaApiError extends Error {
  public readonly code?: number;
  public readonly status: number;
  public readonly isTokenExpired: boolean;
  public readonly isRateLimited: boolean;

  constructor(message: string, status: number, code?: number) {
    super(message);
    this.name = "MetaApiError";
    this.status = status;
    this.code = code;
    this.isTokenExpired = code === 190 || status === 401;
    this.isRateLimited = code === 4 || code === 17 || code === 32 || status === 429;
  }
}

export interface InstagramProfile {
  id: string;
  user_id?: string;
  username: string;
  name?: string;
  account_type?: string;
  profile_picture_url?: string;
}

export interface InstagramMediaItem {
  id: string;
  caption?: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM" | "REELS";
  media_product_type?: "REELS" | "FEED" | "AD" | "STORY";
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  comments_count?: number;
  like_count?: number;
}

export interface NormalizedWebhookEvent {
  externalEventId: string;
  igUserId: string;
  eventType: "comments" | "messages" | "message_echoes" | "unknown";
  actorId?: string;
  actorUsername?: string;
  mediaId?: string;
  commentId?: string;
  parentCommentId?: string;
  messageId?: string;
  text?: string;
  rawPayload: Record<string, unknown>;
}
