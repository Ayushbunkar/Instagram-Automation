"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Zap,
  MessageSquare,
  MousePointerClick,
  CheckCircle2,
  Plus,
  Film,
  Plug,
  ArrowUpRight,
} from "lucide-react";
import { Card, Badge, Button, Skeleton } from "@/components/ui/primitives";
import { formatRelativeTime } from "@/lib/utils";

interface AnalyticsData {
  kpis: {
    totalComments: number;
    privateRepliesSent: number;
    incomingDms: number;
    successRate: number;
    linkClicks: number;
    activeAutomations: number;
  };
  recentExecutions: Array<{
    id: string;
    triggerType: string;
    igActorUsername: string | null;
    inputText: string | null;
    matchedKeyword: string | null;
    status: string;
    isSimulated: boolean;
    createdAt: string;
  }>;
}

export default function DashboardOverviewPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics?range=7d")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Last 7 days of Instagram comment & DM automation performance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/content">
            <Button variant="secondary" size="sm">
              <Film className="h-3.5 w-3.5" />
              Browse Reels
            </Button>
          </Link>
          <Link href="/dashboard/automations/new">
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              New Automation
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))
        ) : (
          <>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Active Automations</span>
                <Zap className="h-4 w-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-semibold mt-2">
                {data?.kpis.activeAutomations ?? 0}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                Listening on webhooks
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>DMs Sent</span>
                <MessageSquare className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-semibold mt-2">
                {data?.kpis.privateRepliesSent ?? 0}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                {data?.kpis.totalComments ?? 0} comments received
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Resource Link Clicks</span>
                <MousePointerClick className="h-4 w-4 text-sky-500" />
              </div>
              <p className="text-2xl font-semibold mt-2">
                {data?.kpis.linkClicks ?? 0}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                Tracked via /r/ links
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Delivery Success Rate</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-semibold mt-2">
                {data?.kpis.successRate ?? 100}%
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                Idempotent execution
              </p>
            </Card>
          </>
        )}
      </div>

      {/* Quick Start + Recent Executions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-semibold">Quick Actions</h2>
          <div className="space-y-2">
            <Link
              href="/dashboard/integrations"
              className="flex items-center justify-between p-3 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs"
            >
              <span className="flex items-center gap-2 font-medium">
                <Plug className="h-4 w-4 text-indigo-500" />
                Configure Meta & Webhooks
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
            </Link>
            <Link
              href="/dashboard/files"
              className="flex items-center justify-between p-3 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs"
            >
              <span className="flex items-center gap-2 font-medium">
                <Zap className="h-4 w-4 text-emerald-500" />
                Upload PDF Guide / Resource
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
            </Link>
            <Link
              href="/dashboard/content"
              className="flex items-center justify-between p-3 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs"
            >
              <span className="flex items-center gap-2 font-medium">
                <Film className="h-4 w-4 text-pink-500" />
                Attach Rule to a Reel
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
            </Link>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Recent Executions</h2>
            <Link
              href="/dashboard/logs"
              className="text-xs text-indigo-500 hover:underline"
            >
              View all logs
            </Link>
          </div>

          {!data?.recentExecutions?.length ? (
            <p className="text-xs text-zinc-500 py-8 text-center">
              No automation executions yet. Create an automation and test it in
              Integrations &gt; Simulation Mode or via live Instagram comments.
            </p>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {data.recentExecutions.slice(0, 6).map((ex) => (
                <div
                  key={ex.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">
                        @{ex.igActorUsername || "user"}
                      </span>
                      {ex.matchedKeyword && (
                        <Badge variant="indigo">{ex.matchedKeyword}</Badge>
                      )}
                      {ex.isSimulated && (
                        <Badge variant="warning">Simulated</Badge>
                      )}
                    </div>
                    <p className="text-zinc-500 truncate mt-0.5">
                      {ex.inputText || ex.triggerType}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={ex.status === "success" ? "success" : "danger"}
                    >
                      {ex.status}
                    </Badge>
                    <span className="text-zinc-400">
                      {formatRelativeTime(ex.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
