import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { jobQueue, webhookEvents } from "@/db/schema";
import { processNormalizedWebhookEvent } from "@/services/automation/engine";
import { InstagramWebhookService } from "@/services/instagram/webhook.service";

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");

  const result = InstagramWebhookService.verifyChallenge({
    mode,
    token,
    challenge,
  });

  if (result.valid && result.challenge) {
    return new NextResponse(result.challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  const signatureValid = InstagramWebhookService.verifySignature(
    rawBody,
    signature
  );

  if (!signatureValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const normalizedEvents = InstagramWebhookService.normalizePayload(payload);

  for (const event of normalizedEvents) {
    // Idempotency check via unique externalEventId
    const [existing] = await db
      .select({ id: webhookEvents.id })
      .from(webhookEvents)
      .where(eq(webhookEvents.externalEventId, event.externalEventId))
      .limit(1);

    if (existing) {
      continue;
    }

    const [inserted] = await db
      .insert(webhookEvents)
      .values({
        externalEventId: event.externalEventId,
        igUserId: event.igUserId,
        eventType: event.eventType,
        payload: event.rawPayload,
        signatureValid,
        status: "pending",
      })
      .returning({ id: webhookEvents.id });

    // Enqueue in durable DB job queue for retry safety
    const [job] = await db
      .insert(jobQueue)
      .values({
        jobType: "process_webhook_event",
        payload: { webhookEventId: inserted.id, event },
        status: "processing",
        attempts: 1,
      })
      .returning({ id: jobQueue.id });

    // Process immediately within request lifecycle; if it fails, Cron retries from job_queue
    const outcome = await processNormalizedWebhookEvent(inserted.id, event);
    await db
      .update(jobQueue)
      .set({
        status: outcome.status === "failed" ? "failed" : "completed",
      })
      .where(eq(jobQueue.id, job.id));
  }

  return NextResponse.json({ received: true, count: normalizedEvents.length });
}
