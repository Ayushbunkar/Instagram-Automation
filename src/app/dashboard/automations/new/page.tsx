import React, { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AutomationBuilder } from "@/components/automation-builder";

async function BuilderWithParams({
  searchParams,
}: {
  searchParams: Promise<{ mediaId?: string }>;
}) {
  const sp = await searchParams;
  return <AutomationBuilder preselectedMediaId={sp.mediaId ?? null} />;
}

export default function NewAutomationPage({
  searchParams,
}: {
  searchParams: Promise<{ mediaId?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/automations"
          className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Create Automation
          </h1>
          <p className="text-xs text-zinc-500">
            Configure trigger, keywords, public reply, and private DM delivery.
          </p>
        </div>
      </div>

      <Suspense fallback={<div className="h-64 rounded-lg bg-zinc-900 animate-pulse" />}>
        <BuilderWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
