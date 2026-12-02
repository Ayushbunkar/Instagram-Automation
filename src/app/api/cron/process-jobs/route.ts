import { NextRequest, NextResponse } from "next/server";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { jobQueue } from "@/db/schema";
import { processNormalizedWebhookEvent } from "@/services/automation/engine";
import type { NormalizedWebhookEvent } from "@/services/instagram/types";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pendingJobs = await db
    .select()
    .from(jobQueue)
    .where(
      and(
        eq(jobQueue.status, "failed"),
        lt(jobQueue.attempts, 3)
      )
    )
    .limit(20);

  let retried = 0;
  for (const job of pendingJobs) {
    if (job.jobType === "process_webhook_event") {
      const payload = job.payload as {
        webhookEventId: string;
        event: NormalizedWebhookEvent;
      };
      const outcome = await processNormalizedWebhookEvent(
        payload.webhookEventId,
        payload.event
      );
      await db
        .update(jobQueue)
        .set({
          attempts: job.attempts + 1,
          status: outcome.status === "failed" ? "failed" : "completed",
        })
        .where(eq(jobQueue.id, job.id));
      retried += 1;
    }
  }

  return NextResponse.json({ ok: true, retried });
}
