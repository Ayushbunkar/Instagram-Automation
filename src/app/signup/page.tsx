"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Zap, Loader2 } from "lucide-react";
import { Button, Input } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { PublicNavbar } from "@/components/public-navbar";

export default function SignupPage() {
  const router = useRouter();
  const { toast } = useApp();
  const [name, setName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          workspaceName: workspaceName || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Signup failed", description: data.error, variant: "error" });
        return;
      }
      toast({ title: "Workspace created", variant: "success" });
      router.push("/onboarding");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-[#09090B]">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-6">
        <div className="flex items-center gap-2 font-semibold text-base mb-6">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 text-white">
            <Zap className="h-4 w-4" />
          </span>
          ReelPilot
        </div>
        <h1 className="text-lg font-semibold">Create your account</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Start automating Instagram comments and DMs in minutes.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="block text-xs font-medium mb-1">Full name</label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ayush Sharma"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Workspace name
            </label>
            <Input
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              placeholder="Creator Studio"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Password</label>
            <Input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full mt-2">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Workspace
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-500">
          Already have an account?{" "}
          <Link href="/login" className="text-indigo-500 hover:underline">
            Sign in
          </Link>
        </p>
        </div>
      </div>
    </div>
  );
}
