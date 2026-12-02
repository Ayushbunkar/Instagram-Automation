import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import {
  automationExecutions,
  automations,
  instagramMedia,
  linkClicks,
  webhookEvents,
} from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const range = req.nextUrl.searchParams.get("range") || "7d";
    const days = range === "today" ? 1 : range === "30d" ? 30 : 7;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [executions, clicks, events, autoRows, mediaRows] = await Promise.all([
      db
        .select()
        .from(automationExecutions)
        .where(
          and(
            eq(automationExecutions.workspaceId, ctx.workspace.id),
            gte(automationExecutions.createdAt, since)
          )
        )
        .orderBy(desc(automationExecutions.createdAt)),
      db
        .select()
        .from(linkClicks)
        .where(
          and(
            eq(linkClicks.workspaceId, ctx.workspace.id),
            gte(linkClicks.clickedAt, since)
          )
        ),
      db
        .select()
        .from(webhookEvents)
        .where(
          and(
            eq(webhookEvents.workspaceId, ctx.workspace.id),
            gte(webhookEvents.createdAt, since)
          )
        ),
      db
        .select()
        .from(automations)
        .where(eq(automations.workspaceId, ctx.workspace.id)),
      db
        .select()
        .from(instagramMedia)
        .where(eq(instagramMedia.workspaceId, ctx.workspace.id)),
    ]);

    const totalComments = events.filter((e) => e.eventType === "comments").length;
    const incomingDms = events.filter((e) => e.eventType === "messages").length;
    const successfulExecs = executions.filter((e) => e.status === "success");
    const failedExecs = executions.filter((e) => e.status === "failed");
    const dmsSent = successfulExecs.filter((e) => e.dmSent).length;
    const publicRepliesSent = successfulExecs.filter(
      (e) => e.publicReplySent
    ).length;

    const successRate =
      executions.length > 0
        ? Math.round((successfulExecs.length / executions.length) * 100)
        : 100;

    // Group daily activity
    const dailyMap = new Map<
      string,
      { date: string; comments: number; dms: number; clicks: number }
    >();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000)
        .toISOString()
        .slice(0, 10);
      dailyMap.set(d, { date: d, comments: 0, dms: 0, clicks: 0 });
    }
    for (const ev of events) {
      const d = ev.createdAt.toISOString().slice(0, 10);
      const bucket = dailyMap.get(d);
      if (bucket) {
        if (ev.eventType === "comments") bucket.comments += 1;
        if (ev.eventType === "messages") bucket.dms += 1;
      }
    }
    for (const c of clicks) {
      const d = c.clickedAt.toISOString().slice(0, 10);
      const bucket = dailyMap.get(d);
      if (bucket) bucket.clicks += 1;
    }

    // Top keywords
    const kwCounts = new Map<string, number>();
    for (const ex of successfulExecs) {
      if (ex.matchedKeyword) {
        kwCounts.set(
          ex.matchedKeyword,
          (kwCounts.get(ex.matchedKeyword) || 0) + 1
        );
      }
    }
    const topKeywords = Array.from(kwCounts.entries())
      .map(([keyword, count]) => ({ keyword, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Top Reels
    const mediaExecCounts = new Map<string, number>();
    for (const ex of successfulExecs) {
      if (ex.igMediaId) {
        mediaExecCounts.set(
          ex.igMediaId,
          (mediaExecCounts.get(ex.igMediaId) || 0) + 1
        );
      }
    }
    const topReels = Array.from(mediaExecCounts.entries())
      .map(([igMediaId, count]) => {
        const media = mediaRows.find((m) => m.igMediaId === igMediaId);
        return {
          igMediaId,
          caption: media?.caption || "Instagram Media",
          count,
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return NextResponse.json({
      kpis: {
        totalComments,
        matchingComments: successfulExecs.filter((e) => e.igCommentId).length,
        privateRepliesSent: dmsSent,
        publicRepliesSent,
        incomingDms,
        keywordTriggers: successfulExecs.filter((e) => e.matchedKeyword).length,
        successRate,
        failedExecutions: failedExecs.length,
        linkClicks: clicks.length,
        activeAutomations: autoRows.filter((a) => a.status === "active").length,
      },
      dailySeries: Array.from(dailyMap.values()),
      topKeywords,
      topReels,
      recentExecutions: executions.slice(0, 15),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load analytics" },
      { status: 500 }
    );
  }
}
