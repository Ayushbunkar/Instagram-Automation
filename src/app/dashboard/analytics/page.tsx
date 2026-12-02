"use client";

import React, { useEffect, useState } from "react";
import { Card, Badge, Skeleton } from "@/components/ui/primitives";

interface AnalyticsPayload {
  kpis: {
    totalComments: number;
    matchingComments: number;
    privateRepliesSent: number;
    publicRepliesSent: number;
    incomingDms: number;
    keywordTriggers: number;
    successRate: number;
    failedExecutions: number;
    linkClicks: number;
  };
  dailySeries: Array<{
    date: string;
    comments: number;
    dms: number;
    clicks: number;
  }>;
  topKeywords: Array<{ keyword: string; count: number }>;
  topReels: Array<{ igMediaId: string; caption: string; count: number }>;
}

export default function AnalyticsPage() {
  const [range, setRange] = useState("7d");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/analytics?range=${range}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range]);

  const maxDaily = Math.max(
    1,
    ...(data?.dailySeries || []).map((d) => d.comments + d.dms + d.clicks)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Analytics</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Tracked webhook events, DM deliveries, and resource link clicks.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {[
            { id: "today", label: "Today" },
            { id: "7d", label: "Last 7 Days" },
            { id: "30d", label: "Last 30 Days" },
          ].map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border ${
                range === r.id
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "border-zinc-200 dark:border-zinc-800 text-zinc-500"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: "Comments", value: data?.kpis.totalComments ?? 0 },
              { label: "DMs Sent", value: data?.kpis.privateRepliesSent ?? 0 },
              { label: "Incoming DMs", value: data?.kpis.incomingDms ?? 0 },
              { label: "Link Clicks", value: data?.kpis.linkClicks ?? 0 },
              { label: "Success Rate", value: `${data?.kpis.successRate ?? 100}%` },
            ].map((m) => (
              <Card key={m.label} className="p-4">
                <p className="text-xs text-zinc-500">{m.label}</p>
                <p className="text-xl font-semibold mt-1">{m.value}</p>
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <h2 className="text-sm font-semibold mb-4">
              Daily Activity (Comments, DMs &amp; Clicks)
            </h2>
            <div className="flex items-end gap-2 h-44 pt-4">
              {(data?.dailySeries || []).map((d) => {
                const total = d.comments + d.dms + d.clicks;
                const heightPct = Math.max(6, Math.round((total / maxDaily) * 100));
                return (
                  <div
                    key={d.date}
                    className="flex-1 flex flex-col items-center gap-1.5"
                    title={`${d.date}: ${d.comments} comments, ${d.dms} DMs, ${d.clicks} clicks`}
                  >
                    <div
                      className="w-full max-w-[32px] rounded-t bg-indigo-600/80 hover:bg-indigo-500 transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[10px] text-zinc-400">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5">
              <h2 className="text-sm font-semibold mb-3">Top Keywords</h2>
              {!data?.topKeywords?.length ? (
                <p className="text-xs text-zinc-500">No keyword triggers yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.topKeywords.map((k) => (
                    <div
                      key={k.keyword}
                      className="flex items-center justify-between text-xs"
                    >
                      <Badge variant="indigo">{k.keyword}</Badge>
                      <span className="font-medium">{k.count} triggers</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold mb-3">Top Reels</h2>
              {!data?.topReels?.length ? (
                <p className="text-xs text-zinc-500">No Reel executions yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.topReels.map((r) => (
                    <div
                      key={r.igMediaId}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="truncate text-zinc-400">{r.caption}</span>
                      <span className="font-medium shrink-0">
                        {r.count} runs
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
