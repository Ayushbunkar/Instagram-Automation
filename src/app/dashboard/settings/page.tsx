"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2, Save } from "lucide-react";
import { Card, Badge, Button, Input } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";

export default function SettingsPage() {
  const router = useRouter();
  const { toast } = useApp();
  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [plan, setPlan] = useState("free");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setUserName(d.user.name);
          setEmail(d.user.email);
          setWorkspaceName(d.workspace.name);
          setPlan(d.workspace.plan);
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userName, workspaceName }),
      });
      if (res.ok) {
        toast({ title: "Settings updated", variant: "success" });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const a = document.createElement("a");
    a.href = "/api/settings";
    a.download = "reelpilot-export.json";
    a.click();
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Are you sure you want to delete your account?")) return;
    const res = await fetch("/api/settings", { method: "DELETE" });
    if (res.ok) {
      router.push("/login");
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Manage your profile, workspace, data export, and billing plan.
        </p>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold mb-4">Profile &amp; Workspace</h2>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <Input
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <Input value={email} disabled />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Workspace Name
            </label>
            <Input
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            Save Changes
          </Button>
        </form>
      </Card>

      <Card className="p-5 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Plan &amp; Billing</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Current plan: <span className="uppercase font-medium">{plan}</span>
          </p>
        </div>
        <Badge variant="indigo">Free Tier</Badge>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold">Data &amp; Privacy</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" />
            Export Workspace JSON
          </Button>
          <Button variant="danger" size="sm" onClick={handleDeleteAccount}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete Account
          </Button>
        </div>
      </Card>
    </div>
  );
}
