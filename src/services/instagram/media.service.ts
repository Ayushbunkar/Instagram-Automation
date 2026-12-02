import {
  MetaApiError,
  type InstagramMediaItem,
  type MetaApiErrorPayload,
} from "./types";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

export class InstagramMediaService {
  /**
   * Fetches Reels & Posts for the connected Instagram account with pagination.
   */
  static async fetchMedia(
    accessToken: string,
    igUserId: string,
    maxPages = 3
  ): Promise<InstagramMediaItem[]> {
    const fields = [
      "id",
      "caption",
      "media_type",
      "media_product_type",
      "media_url",
      "thumbnail_url",
      "permalink",
      "timestamp",
      "comments_count",
      "like_count",
    ].join(",");

    let nextUrl: string | null =
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(igUserId)}/media?fields=${fields}&limit=25&access_token=${encodeURIComponent(accessToken)}`;

    const items: InstagramMediaItem[] = [];
    let page = 0;

    while (nextUrl && page < maxPages) {
      const res = await fetch(nextUrl);
      const data = (await res.json()) as {
        data?: InstagramMediaItem[];
        paging?: { next?: string };
      } & MetaApiErrorPayload;

      if (!res.ok || data.error) {
        throw new MetaApiError(
          data.error?.message || "Failed to fetch Instagram media",
          res.status,
          data.error?.code
        );
      }

      if (Array.isArray(data.data)) {
        items.push(...data.data);
      }

      nextUrl = data.paging?.next ?? null;
      page += 1;
    }

    return items;
  }
}
