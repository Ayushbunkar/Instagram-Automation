"use client";

import React, { useEffect, useState } from "react";
import { ScrollText } from "lucide-react";
import { Card, Badge, EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatRelativeTime } from "@/lib/utils";

interface ActivityLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
}

interface WebhookEventItem {
  id: string;
  externalEventId: string;
  eventType: string;
  status: string;
  signatureValid: boolean;
  errorMessage: string | null;
  createdAt: string;
}

export default function LogsPage() {
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [events, setEvents] = useState<WebhookEventItem[]>([]);
  const [tab, setTab] = useState<"webhooks" | "activity">("webhooks");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/logs")
      .then((r) => (r.ok ? r.json() : { activityLogs: [], webhookEvents: [] }))
      .then((d) => {
        setLogs(d.activityLogs || []);
        setEvents(d.webhookEvents || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Activity &amp; Webhook Logs
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Inspect incoming Meta webhooks, signature checks, and workspace audit events.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTab("webhooks")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border ${
              tab === "webhooks"
                ? "bg-indigo-600 text-white border-indigo-600"
                : "border-zinc-200 dark:border-zinc-800 text-zinc-500"
            }`}
          >
            Webhook Events ({events.length})
          </button>
          <button
            onClick={() => setTab("activity")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border ${
              tab === "activity"
                ? "bg-indigo-600 text-white border-indigo-600"
                : "border-zinc-200 dark:border-zinc-800 text-zinc-500"
            }`}
          >
            Audit Logs ({logs.length})
          </button>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : tab === "webhooks" ? (
        events.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="No webhook events yet"
            description="Incoming Instagram comments and DMs will be logged here with idempotency IDs."
          />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                <tr>
                  <th className="p-3 font-medium">Event ID</th>
                  <th className="p-3 font-medium">Type</th>
                  <th className="p-3 font-medium">Signature</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="p-3 font-mono text-[11px] truncate max-w-[180px]">
                      {ev.externalEventId}
                    </td>
                    <td className="p-3">
                      <Badge variant="indigo">{ev.eventType}</Badge>
                    </td>
                    <td className="p-3">
                      <Badge variant={ev.signatureValid ? "success" : "danger"}>
                        {ev.signatureValid ? "Valid" : "Invalid"}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <Badge
                        variant={
                          ev.status === "processed"
                            ? "success"
                            : ev.status === "failed"
                              ? "danger"
                              : "default"
                        }
                      >
                        {ev.status}
                      </Badge>
                    </td>
                    <td className="p-3 text-zinc-400">
                      {formatRelativeTime(ev.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      ) : logs.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No audit logs yet"
          description="Workspace actions appear here."
        />
      ) : (
        <Card className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {logs.map((l) => (
            <div
              key={l.id}
              className="p-3.5 flex items-center justify-between text-xs"
            >
              <div>
                <span className="font-medium">{l.action}</span>
                <span className="text-zinc-500 ml-2">({l.entityType})</span>
              </div>
              <span className="text-zinc-400">
                {formatRelativeTime(l.createdAt)}
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
