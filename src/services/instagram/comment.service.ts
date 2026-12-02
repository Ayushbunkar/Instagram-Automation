import { MetaApiError, type MetaApiErrorPayload } from "./types";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

export class InstagramCommentService {
  /**
   * Posts a public reply to an Instagram comment.
   */
  static async replyPublicly(
    commentId: string,
    message: string,
    accessToken: string
  ): Promise<{ id: string }> {
    const res = await fetch(
      `https://graph.instagram.com/${GRAPH_VERSION}/${encodeURIComponent(commentId)}/replies`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ message }),
      }
    );

    const data = (await res.json()) as { id?: string } & MetaApiErrorPayload;
    if (!res.ok || data.error || !data.id) {
      throw new MetaApiError(
        data.error?.message || "Failed to post public comment reply",
        res.status,
        data.error?.code
      );
    }

    return { id: data.id };
  }
}
