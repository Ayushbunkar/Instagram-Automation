import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { instagramConnections, webhookEvents } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";
import { processNormalizedWebhookEvent } from "@/services/automation/engine";
import type { NormalizedWebhookEvent } from "@/services/instagram/types";

const simSchema = z.object({
  connectionId: z.string().uuid(),
  eventType: z.enum(["comments", "messages"]),
  mediaId: z.string().optional(),
  actorUsername: z.string().min(1).default("test_creator"),
  text: z.string().min(1),
});

/**
 * Explicit Simulation Mode endpoint: runs a simulated comment or DM event
 * through the exact same rule engine without calling external Meta APIs.
 */
export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = simSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid simulation payload" },
        { status: 400 }
      );
    }

    const [conn] = await db
      .select()
      .from(instagramConnections)
      .where(
        and(
          eq(instagramConnections.id, parsed.data.connectionId),
          eq(instagramConnections.workspaceId, ctx.workspace.id)
        )
      )
      .limit(1);

    if (!conn) {
      return NextResponse.json({ error: "Connection not found" }, { status: 404 });
    }

    const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const event: NormalizedWebhookEvent = {
      externalEventId: `sim_${parsed.data.eventType}_${uid}`,
      igUserId: conn.igUserId,
      eventType: parsed.data.eventType,
      actorId: `sim_actor_${parsed.data.actorUsername}`,
      actorUsername: parsed.data.actorUsername,
      mediaId: parsed.data.mediaId,
      commentId: parsed.data.eventType === "comments" ? `sim_cmt_${uid}` : undefined,
      messageId: parsed.data.eventType === "messages" ? `sim_msg_${uid}` : undefined,
      text: parsed.data.text,
      rawPayload: { simulated: true, ...parsed.data },
    };

    const [inserted] = await db
      .insert(webhookEvents)
      .values({
        workspaceId: ctx.workspace.id,
        externalEventId: event.externalEventId,
        igUserId: conn.igUserId,
        eventType: event.eventType,
        payload: event.rawPayload,
        signatureValid: true,
        status: "pending",
      })
      .returning({ id: webhookEvents.id });

    const result = await processNormalizedWebhookEvent(inserted.id, event, {
      simulate: true,
    });

    return NextResponse.json({
      simulated: true,
      webhookEventId: inserted.id,
      ...result,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Simulation failed" }, { status: 500 });
  }
}
