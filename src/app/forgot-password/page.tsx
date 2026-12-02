"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Zap } from "lucide-react";
import { Button, Input } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { PublicNavbar } from "@/components/public-navbar";

export default function ForgotPasswordPage() {
  const { toast } = useApp();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (res.ok) {
      setSubmitted(true);
      toast({ title: "Reset requested", description: data.message, variant: "info" });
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
        <h1 className="text-lg font-semibold">Reset password</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Enter your email to generate a password reset token.
        </p>

        {submitted ? (
          <div className="mt-5 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400">
            If an account exists for {email}, a reset token has been generated.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
            />
            <Button type="submit" className="w-full">
              Send Reset Link
            </Button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-zinc-500">
          <Link href="/login" className="text-indigo-500 hover:underline">
            Back to Sign in
          </Link>
        </p>
        </div>
      </div>
    </div>
  );
}
