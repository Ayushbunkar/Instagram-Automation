"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Film,
  Search,
  RefreshCw,
  Zap,
  MessageSquare,
  ExternalLink,
  Plus,
} from "lucide-react";
import {
  Card,
  Badge,
  Button,
  Input,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers";

interface MediaItem {
  id: string;
  igMediaId: string;
  mediaType: string;
  mediaProductType: string | null;
  caption: string | null;
  thumbnailUrl: string | null;
  permalink: string | null;
  commentsCount: number | null;
  publishedAt: string | null;
  hasActiveAutomation: boolean;
  automations: Array<{ id: string; name: string; status: string }>;
}

export default function ContentLibraryPage() {
  const { toast } = useApp();
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<MediaItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ filter });
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/media?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setMedia(d.media || []);
      }
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ filter });
    if (search.trim()) params.set("q", search.trim());
    fetch(`/api/media?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : { media: [] }))
      .then((d) => {
        if (!cancelled) setMedia(d.media || []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filter, search]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const accRes = await fetch("/api/instagram/accounts");
      const accData = await accRes.json();
      const conn = accData.accounts?.[0];
      if (!conn) {
        toast({
          title: "No Instagram account connected",
          description: "Connect an account in Integrations first.",
          variant: "error",
        });
        return;
      }
      const res = await fetch("/api/instagram/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: conn.id }),
      });
      const d = await res.json();
      if (res.ok) {
        toast({
          title: d.simulated
            ? "Simulation content refreshed"
            : `Synced ${d.synced} media items`,
          variant: "success",
        });
        load();
      } else {
        toast({ title: "Sync failed", description: d.error, variant: "error" });
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Instagram Content
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Select any Reel or Post to attach a Comment-to-DM automation.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={handleSync} disabled={syncing}>
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          Sync from Instagram
        </Button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: "all", label: "All Content" },
            { id: "reels", label: "Reels" },
            { id: "posts", label: "Posts" },
            { id: "active", label: "Active Automations" },
            { id: "none", label: "No Automation" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap border transition-colors ${
                filter === f.id
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search captions..."
            className="pl-8"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
      ) : media.length === 0 ? (
        <EmptyState
          icon={Film}
          title="No Instagram media found"
          description="Connect your Instagram account and click Sync from Instagram to fetch your Reels and Posts."
          action={
            <Link href="/dashboard/integrations">
              <Button size="sm">Go to Integrations</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {media.map((item) => (
            <Card
              key={item.id}
              className="overflow-hidden flex flex-col justify-between"
            >
              <div
                onClick={() => setSelected(item)}
                className="cursor-pointer group"
              >
                <div className="aspect-video bg-zinc-900 relative flex items-center justify-center overflow-hidden border-b border-zinc-200 dark:border-zinc-800">
                  {item.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.thumbnailUrl}
                      alt={item.caption || "Instagram media"}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-zinc-500">
                      <Film className="h-8 w-8" />
                      <span className="text-[11px]">
                        {item.mediaProductType || item.mediaType}
                      </span>
                    </div>
                  )}
                  <div className="absolute top-2 left-2 flex gap-1.5">
                    <Badge variant="default">
                      {item.mediaProductType || item.mediaType}
                    </Badge>
                    {item.hasActiveAutomation && (
                      <Badge variant="success">Active</Badge>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 line-clamp-2 min-h-[32px]">
                    {item.caption || "No caption"}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      {item.commentsCount ?? 0} comments
                    </span>
                    <span>
                      {item.publishedAt
                        ? new Date(item.publishedAt).toLocaleDateString()
                        : "Recent"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-4 pb-4 flex items-center gap-2">
                <Link
                  href={`/dashboard/automations/new?mediaId=${item.id}`}
                  className="flex-1"
                >
                  <Button size="sm" className="w-full">
                    <Plus className="h-3.5 w-3.5" />
                    Create Automation
                  </Button>
                </Link>
                {item.permalink && (
                  <a
                    href={item.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 w-8 flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Reel Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <Card
            className="max-w-lg w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge variant="indigo">
                  {selected.mediaProductType || selected.mediaType}
                </Badge>
                <h3 className="text-sm font-semibold mt-2">
                  Media Configuration
                </h3>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelected(null)}
              >
                Close
              </Button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {selected.caption || "No caption"}
            </p>
            <div className="space-y-2">
              <p className="text-xs font-medium">Linked Automations</p>
              {selected.automations.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No automations linked to this Reel yet.
                </p>
              ) : (
                selected.automations.map((a) => (
                  <Link
                    key={a.id}
                    href={`/dashboard/automations/${a.id}`}
                    className="flex items-center justify-between p-2.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <Zap className="h-3.5 w-3.5 text-indigo-500" />
                      {a.name}
                    </span>
                    <Badge variant={a.status === "active" ? "success" : "default"}>
                      {a.status}
                    </Badge>
                  </Link>
                ))
              )}
            </div>
            <Link href={`/dashboard/automations/new?mediaId=${selected.id}`}>
              <Button className="w-full">
                <Plus className="h-4 w-4" />
                Create Automation for this Reel
              </Button>
            </Link>
          </Card>
        </div>
      )}
    </div>
  );
}
