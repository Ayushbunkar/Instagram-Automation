"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Zap,
  Plus,
  Play,
  Pause,
  Trash2,
  Edit,
  Film,
} from "lucide-react";
import {
  Card,
  Badge,
  Button,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { formatRelativeTime } from "@/lib/utils";

interface AutomationItem {
  id: string;
  name: string;
  status: string;
  executionCount: number;
  lastExecutedAt: string | null;
  igMediaId: string | null;
  trigger: { triggerType: string } | null;
  keywords: Array<{ id: string; keyword: string }>;
  media: { caption: string | null } | null;
}

export default function AutomationsListPage() {
  const { toast } = useApp();
  const [items, setItems] = useState<AutomationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/automations");
      if (res.ok) {
        const data = await res.json();
        setItems(data.automations || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/automations")
      .then((r) => (r.ok ? r.json() : { automations: [] }))
      .then((data) => {
        if (!cancelled) setItems(data.automations || []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleStatus = async (item: AutomationItem) => {
    const nextStatus = item.status === "active" ? "paused" : "active";
    const res = await fetch(`/api/automations/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast({ title: `Automation ${nextStatus}`, variant: "success" });
      load();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/automations/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Automation deleted", variant: "info" });
      load();
    }
  };

  const handleBulk = async (action: "activate" | "pause" | "delete") => {
    if (selectedIds.length === 0) return;
    const res = await fetch("/api/automations/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedIds, action }),
    });
    if (res.ok) {
      toast({ title: `Bulk ${action} completed`, variant: "success" });
      setSelectedIds([]);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Automations</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Manage Comment-to-DM, Any-Comment, and DM Keyword rules.
          </p>
        </div>
        <Link href="/dashboard/automations/new">
          <Button size="sm">
            <Plus className="h-3.5 w-3.5" />
            Create Automation
          </Button>
        </Link>
      </div>

      {selectedIds.length > 0 && (
        <Card className="p-3 flex items-center justify-between gap-3">
          <span className="text-xs font-medium">
            {selectedIds.length} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleBulk("activate")}
            >
              Activate
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleBulk("pause")}
            >
              Pause
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => handleBulk("delete")}
            >
              Delete
            </Button>
          </div>
        </Card>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Zap}
          title="No automations yet"
          description="Create your first Comment-to-DM rule to automatically reply and deliver PDFs."
          action={
            <Link href="/dashboard/automations/new">
              <Button size="sm">Create Automation</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={item.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(item.id)}
                  onChange={(e) => {
                    setSelectedIds((prev) =>
                      e.target.checked
                        ? [...prev, item.id]
                        : prev.filter((x) => x !== item.id)
                    );
                  }}
                  className="mt-1 rounded border-zinc-300 dark:border-zinc-700"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href={`/dashboard/automations/${item.id}`}
                      className="text-sm font-semibold hover:text-indigo-500 truncate"
                    >
                      {item.name}
                    </Link>
                    <Badge
                      variant={
                        item.status === "active"
                          ? "success"
                          : item.status === "paused"
                            ? "warning"
                            : "default"
                      }
                    >
                      {item.status}
                    </Badge>
                    {item.trigger && (
                      <Badge variant="indigo">
                        {item.trigger.triggerType.replace("_", " ")}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-zinc-500 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Film className="h-3 w-3" />
                      {item.media?.caption
                        ? item.media.caption.slice(0, 42)
                        : item.igMediaId
                          ? "Selected Reel"
                          : "All Media / DM"}
                    </span>
                    {item.keywords.length > 0 && (
                      <span>
                        Keywords:{" "}
                        {item.keywords.map((k) => k.keyword).join(", ")}
                      </span>
                    )}
                    <span>{item.executionCount} runs</span>
                    <span>
                      Last: {formatRelativeTime(item.lastExecutedAt)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => toggleStatus(item)}
                >
                  {item.status === "active" ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Activate
                    </>
                  )}
                </Button>
                <Link href={`/dashboard/automations/${item.id}`}>
                  <Button size="sm" variant="ghost">
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDelete(item.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
