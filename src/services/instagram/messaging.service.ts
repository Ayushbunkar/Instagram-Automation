import { MetaApiError, type MetaApiErrorPayload } from "./types";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v22.0";

export interface SendMessageOptions {
  igUserId: string;
  accessToken: string;
  recipient: { comment_id: string } | { id: string };
  text: string;
  button?: { title: string; url: string } | null;
}

export class InstagramMessagingService {
  /**
   * Sends a private reply to a comment OR a direct message to an IG-scoped user ID.
   * Uses official Instagram Messaging API: POST /{ig-user-id}/messages
   */
  static async sendMessage(
    opts: SendMessageOptions
  ): Promise<{ messageId: string; recipientId?: string }> {
    const messagePayload: Record<string, unknown> = opts.button
      ? {
          attachment: {
            type: "template",
            payload: {
              template_type: "button",
              text: opts.text,
              buttons: [
                {
                  type: "web_url",
                  url: opts.button.url,
                  title: opts.button.title.slice(0, 20),
                },
              ],
            },
          },
        }
      : { text: opts.text };

    const res = await fetch(
      `https://graph.instagram.com/${GRAPH_VERSION}/${encodeURIComponent(opts.igUserId)}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${opts.accessToken}`,
        },
        body: JSON.stringify({
          recipient: opts.recipient,
          message: messagePayload,
        }),
      }
    );

    const data = (await res.json()) as {
      message_id?: string;
      recipient_id?: string;
    } & MetaApiErrorPayload;

    if (!res.ok || data.error || !data.message_id) {
      throw new MetaApiError(
        data.error?.message || "Failed to send Instagram DM",
        res.status,
        data.error?.code
      );
    }

    return {
      messageId: data.message_id,
      recipientId: data.recipient_id,
    };
  }
}
