"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Copy,
  RefreshCw,
  Unplug,
  Sparkles,
  Play,
  ShieldCheck,
} from "lucide-react";
import { Card, Badge, Button, Input, InstagramIcon } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { formatRelativeTime } from "@/lib/utils";

interface IgAccount {
  id: string;
  igUserId: string;
  username: string;
  accountType: string;
  permissions: string[];
  status: string;
  isSimulated: boolean;
  tokenExpiresAt: string | null;
  lastSyncedAt: string | null;
}

export default function IntegrationsPage() {
  const { toast } = useApp();
  const [accounts, setAccounts] = useState<IgAccount[]>([]);
  const [metaConfigured, setMetaConfigured] = useState(false);
  const [loading, setLoading] = useState(false);

  // Simulation Tester state
  const [simType, setSimType] = useState<"comments" | "messages">("comments");
  const [simUsername, setSimUsername] = useState("fan_user");
  const [simText, setSimText] = useState("GUIDE");
  const [simRunning, setSimRunning] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/instagram/accounts");
    if (res.ok) {
      const d = await res.json();
      setAccounts(d.accounts || []);
      setMetaConfigured(Boolean(d.metaConfigured));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/instagram/accounts")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) {
          setAccounts(d.accounts || []);
          setMetaConfigured(Boolean(d.metaConfigured));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleConnectOAuth = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/instagram/oauth/start");
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "OAuth unavailable", description: d.error, variant: "error" });
        return;
      }
      window.location.href = d.url;
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateConnect = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/instagram/simulate-connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "ayush_creator" }),
      });
      if (res.ok) {
        toast({ title: "Simulation account connected", variant: "success" });
        load();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async (connectionId: string) => {
    const res = await fetch("/api/instagram/disconnect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connectionId }),
    });
    if (res.ok) {
      toast({ title: "Account disconnected", variant: "info" });
      load();
    }
  };

  const handleSync = async (connectionId: string) => {
    const res = await fetch("/api/instagram/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connectionId }),
    });
    const d = await res.json();
    if (res.ok) {
      toast({
        title: d.simulated
          ? "Simulation media refreshed"
          : `Synced ${d.synced} media items`,
        variant: "success",
      });
      load();
    } else {
      toast({ title: "Sync failed", description: d.error, variant: "error" });
    }
  };

  const handleSimulateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const conn = accounts.find((a) => a.status === "connected");
    if (!conn) {
      toast({ title: "Connect an account first", variant: "error" });
      return;
    }
    setSimRunning(true);
    try {
      const res = await fetch("/api/webhooks/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: conn.id,
          eventType: simType,
          actorUsername: simUsername,
          text: simText,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        toast({
          title: `Simulation complete (${d.executions} rule(s) triggered)`,
          variant: "success",
        });
      } else {
        toast({ title: "Simulation failed", description: d.error, variant: "error" });
      }
    } finally {
      setSimRunning(false);
    }
  };

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/instagram`
      : "/api/webhooks/instagram";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Integrations</h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Connect your Instagram Professional account, configure Meta Webhooks,
          or test in Simulation Mode.
        </p>
      </div>

      {/* Connected Accounts */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Instagram Accounts</h2>
            <p className="text-xs text-zinc-500">
              Official Meta Instagram Login (Business &amp; Creator accounts).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={handleConnectOAuth}
              disabled={loading || !metaConfigured}
            >
              <InstagramIcon className="h-3.5 w-3.5" />
              Connect Meta OAuth
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleSimulateConnect}
              disabled={loading}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Connect Simulation Account
            </Button>
          </div>
        </div>

        {!metaConfigured && (
          <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-400">
            <code>META_APP_ID</code> and <code>META_APP_SECRET</code> are not
            configured in environment variables yet. Add them in{" "}
            <code>.env</code> / Vercel to enable live Meta OAuth.
          </div>
        )}

        {accounts.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4">
            No Instagram accounts connected yet.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">@{acc.username}</span>
                    <Badge
                      variant={acc.status === "connected" ? "success" : "danger"}
                    >
                      {acc.status}
                    </Badge>
                    {acc.isSimulated && (
                      <Badge variant="warning">Simulation Mode</Badge>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500">
                    Type: {acc.accountType} • Last synced:{" "}
                    {formatRelativeTime(acc.lastSyncedAt)}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Scopes: {acc.permissions.join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleSync(acc.id)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync Media
                  </Button>
                  {acc.status === "connected" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDisconnect(acc.id)}
                    >
                      <Unplug className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Webhook Configuration */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <h2 className="text-sm font-semibold">
            Meta Developer Dashboard Webhook Configuration
          </h2>
        </div>
        <p className="text-xs text-zinc-500">
          Paste this Callback URL into Meta Developer Dashboard → Use cases →
          Customize → Configure webhooks, and subscribe to <code>comments</code>{" "}
          and <code>messages</code>.
        </p>
        <div className="flex items-center gap-2">
          <Input readOnly value={webhookUrl} className="font-mono text-xs" />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              navigator.clipboard.writeText(webhookUrl);
              toast({ title: "Webhook URL copied", variant: "success" });
            }}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </Button>
        </div>
      </Card>

      {/* Simulation Mode Tester */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Simulation Mode Tester
            </h2>
            <p className="text-xs text-zinc-500">
              Test your active automations locally without calling external Meta
              APIs. Simulated executions are clearly labelled.
            </p>
          </div>
          <Badge variant="warning">Simulation</Badge>
        </div>

        <form
          onSubmit={handleSimulateEvent}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <select
            value={simType}
            onChange={(e) =>
              setSimType(e.target.value as "comments" | "messages")
            }
            className="h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
          >
            <option value="comments">Simulated Comment</option>
            <option value="messages">Simulated Incoming DM</option>
          </select>
          <Input
            value={simUsername}
            onChange={(e) => setSimUsername(e.target.value)}
            placeholder="Actor username"
          />
          <Input
            value={simText}
            onChange={(e) => setSimText(e.target.value)}
            placeholder="Text (e.g. GUIDE or NOTES)"
          />
          <Button type="submit" disabled={simRunning}>
            <Play className="h-3.5 w-3.5" />
            Fire Test Event
          </Button>
        </form>
      </Card>
    </div>
  );
}
