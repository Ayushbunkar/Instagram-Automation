"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  AutomationBuilder,
  type AutomationInitialData,
} from "@/components/automation-builder";
import { Skeleton } from "@/components/ui/primitives";

export default function EditAutomationPage() {
  const params = useParams<{ id: string }>();
  const [initial, setInitial] = useState<AutomationInitialData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/automations/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.automation) {
          const a = d.automation;
          setInitial({
            id: a.id,
            name: a.name,
            connectionId: a.connectionId,
            mediaId: a.mediaId,
            igMediaId: a.igMediaId,
            status: a.status,
            triggerType: a.trigger?.triggerType || "keyword_comment",
            matchMode: a.trigger?.matchMode || "contains",
            logicalOperator: a.trigger?.logicalOperator || "OR",
            caseSensitive: a.trigger?.caseSensitive || false,
            firstTimeCommenterOnly: a.trigger?.firstTimeCommenterOnly || false,
            ignoreOwnerComments: a.trigger?.ignoreOwnerComments ?? true,
            excludedUsernames: a.trigger?.excludedUsernames || [],
            keywords: a.keywords || [],
            publicReplyEnabled: a.action?.publicReplyEnabled || false,
            publicReplyTemplates: a.action?.publicReplyTemplates || [],
            dmMessageText: a.action?.dmMessageText || "",
            dmButtonLabel: a.action?.dmButtonLabel || "",
            dmButtonUrl: a.action?.dmButtonUrl || "",
            resourceIds: a.action?.resourceIds || [],
            fallbackDmText: a.action?.fallbackDmText || "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, [params.id]);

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
            Edit Automation
          </h1>
          <p className="text-xs text-zinc-500">
            Update triggers, keywords, or attached resources.
          </p>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : initial ? (
        <AutomationBuilder initialData={initial} />
      ) : (
        <p className="text-sm text-zinc-500">Automation not found.</p>
      )}
    </div>
  );
}
