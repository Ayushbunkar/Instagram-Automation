"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { Button, Card, Badge, InstagramIcon } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";

export default function OnboardingPage() {
  const router = useRouter();
  const { toast } = useApp();
  const [account, setAccount] = useState<{
    id: string;
    username: string;
    accountType: string;
    status: string;
    permissions: string[];
    isSimulated: boolean;
    lastSyncedAt: string | null;
  } | null>(null);
  const [metaConfigured, setMetaConfigured] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadStatus = async () => {
    const res = await fetch("/api/instagram/accounts");
    if (res.ok) {
      const data = await res.json();
      setAccount(data.accounts?.[0] || null);
      setMetaConfigured(Boolean(data.metaConfigured));
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/instagram/accounts")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setAccount(data.accounts?.[0] || null);
          setMetaConfigured(Boolean(data.metaConfigured));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOAuth = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/instagram/oauth/start?redirectAfter=/onboarding");
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Meta OAuth not ready", description: data.error, variant: "error" });
        return;
      }
      window.location.href = data.url;
    } finally {
      setLoading(false);
    }
  };

  const handleSimConnect = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/instagram/simulate-connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "ayush_creator" }),
      });
      if (res.ok) {
        toast({ title: "Simulation account connected", variant: "success" });
        await loadStatus();
      }
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { label: "Create workspace", done: true },
    { label: "Connect Instagram Professional account", done: Boolean(account) },
    { label: "Authorize via official Meta OAuth", done: Boolean(account) },
    { label: "Retrieve account details", done: Boolean(account) },
    { label: "Verify permissions", done: (account?.permissions?.length || 0) > 0 },
    { label: "Fetch Instagram media", done: Boolean(account?.lastSyncedAt) },
    { label: "Complete setup", done: Boolean(account) },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#09090B] py-12 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <Badge variant="indigo">Onboarding Wizard</Badge>
          <h1 className="text-2xl font-semibold mt-2">Connect your Instagram</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            We only use official Meta OAuth. We never ask for your Instagram password.
          </p>
        </div>

        <Card className="p-5 space-y-3">
          {steps.map((s, idx) => (
            <div key={s.label} className="flex items-center gap-3 text-sm">
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  s.done ? "text-emerald-500" : "text-zinc-400 dark:text-zinc-600"
                }`}
              />
              <span className={s.done ? "font-medium" : "text-zinc-500"}>
                Step {idx + 1}: {s.label}
              </span>
            </div>
          ))}
        </Card>

        {account ? (
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-pink-500/10 flex items-center justify-center text-pink-500">
                  <InstagramIcon className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">@{account.username}</span>
                    <Badge variant="success">{account.status}</Badge>
                    {account.isSimulated && <Badge variant="warning">Simulation Mode</Badge>}
                  </div>
                  <p className="text-xs text-zinc-500">
                    Type: {account.accountType} • Permissions: {account.permissions.join(", ")}
                  </p>
                </div>
              </div>
              <Button onClick={() => router.push("/dashboard")}>
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="p-6 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-indigo-500 shrink-0 mt-0.5" />
              <div className="text-xs text-zinc-500 dark:text-zinc-400 space-y-1">
                <p className="font-medium text-zinc-900 dark:text-zinc-100 text-sm">
                  Official Meta Instagram Login
                </p>
                <p>
                  Requests: <code>instagram_business_basic</code>,{" "}
                  <code>instagram_business_manage_comments</code>,{" "}
                  <code>instagram_business_manage_messages</code>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button onClick={handleOAuth} disabled={loading || !metaConfigured}>
                <InstagramIcon className="h-4 w-4" />
                Connect with Meta OAuth
              </Button>
              <Button variant="secondary" onClick={handleSimConnect} disabled={loading}>
                <Sparkles className="h-4 w-4" />
                Use Simulation Mode (Test Locally)
              </Button>
              <Button variant="ghost" onClick={() => router.push("/dashboard")}>
                Skip for now
              </Button>
            </div>

            {!metaConfigured && (
              <p className="text-xs text-amber-500">
                Note: <code>META_APP_ID</code> and <code>META_APP_SECRET</code> are not set in{" "}
                <code>.env</code> yet. You can use Simulation Mode now or configure Meta credentials in Integrations.
              </p>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
