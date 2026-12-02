"use client";

import React, { useEffect, useState } from "react";
import { Users, Search } from "lucide-react";
import {
  Card,
  Badge,
  Input,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { formatRelativeTime } from "@/lib/utils";

interface AudienceMember {
  igActorId: string;
  username: string;
  interactions: number;
  lastInteractionAt: string;
  keywords: string[];
  lastText: string | null;
}

export default function AudiencePage() {
  const [audience, setAudience] = useState<AudienceMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/audience")
      .then((r) => (r.ok ? r.json() : { audience: [] }))
      .then((d) => setAudience(d.audience || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = audience.filter(
    (a) =>
      a.username.toLowerCase().includes(search.toLowerCase()) ||
      a.keywords.some((k) => k.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Audience</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Users who interacted with your Reels or DMs via permitted webhooks.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username or keyword..."
            className="pl-8"
          />
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No audience interactions yet"
          description="When users comment or DM your connected account, their interaction history appears here."
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
              <tr>
                <th className="p-3 font-medium">Instagram User</th>
                <th className="p-3 font-medium">Interactions</th>
                <th className="p-3 font-medium">Triggered Keywords</th>
                <th className="p-3 font-medium">Last Message / Comment</th>
                <th className="p-3 font-medium">Last Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {filtered.map((a) => (
                <tr key={a.igActorId}>
                  <td className="p-3 font-medium">@{a.username}</td>
                  <td className="p-3">{a.interactions}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      {a.keywords.length > 0 ? (
                        a.keywords.map((k) => (
                          <Badge key={k} variant="indigo">
                            {k}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </div>
                  </td>
                  <td className="p-3 text-zinc-500 max-w-xs truncate">
                    {a.lastText || "—"}
                  </td>
                  <td className="p-3 text-zinc-400">
                    {formatRelativeTime(a.lastInteractionAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
