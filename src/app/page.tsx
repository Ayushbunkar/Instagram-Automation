import React, { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Zap, ArrowRight, ShieldCheck, MessageSquare, FileText } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { PublicNavbar } from "@/components/public-navbar";

async function RedirectIfAuthenticated() {
  const ctx = await getAuthContext();
  if (ctx) {
    redirect("/dashboard");
  }
  return null;
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <PublicNavbar />

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-xs text-zinc-300 mb-6">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Built on Official Meta Instagram Platform APIs
        </div>

        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white max-w-2xl leading-tight">
          Turn Instagram Reel comments into instant DM conversions.
        </h1>

        <p className="mt-4 text-base text-zinc-400 max-w-xl">
          Connect your Instagram Professional account, select any Reel, match
          keywords like GUIDE or NOTES, and deliver tracked PDFs &amp; links
          automatically.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/signup"
            className="h-10 px-5 inline-flex items-center gap-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white"
          >
            Create Workspace
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="h-10 px-5 inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-sm font-medium text-zinc-200"
          >
            Sign in to Dashboard
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-4 w-full text-left">
          <div className="rounded-lg border border-zinc-800 bg-[#111114] p-5">
            <Zap className="h-5 w-5 text-indigo-400 mb-3" />
            <h3 className="text-sm font-semibold text-white">
              Keyword &amp; Any-Comment Triggers
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Match exact phrases, whole words, or every eligible top-level
              comment with duplicate protection.
            </p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-[#111114] p-5">
            <FileText className="h-5 w-5 text-emerald-400 mb-3" />
            <h3 className="text-sm font-semibold text-white">
              Tracked PDF &amp; Link Delivery
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Upload guides, templates, or links and measure real click-through
              and download analytics.
            </p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-[#111114] p-5">
            <MessageSquare className="h-5 w-5 text-sky-400 mb-3" />
            <h3 className="text-sm font-semibold text-white">
              Unified DM Inbox &amp; Handoff
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              View webhook-captured conversations, reply manually, and route
              leads to human handoff.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
