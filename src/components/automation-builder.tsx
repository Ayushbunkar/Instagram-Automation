"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  FileText,
  Sparkles,
  Plus,
  X,
  Loader2,
  Send,
} from "lucide-react";
import { Card, Button, Input, Badge } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";

interface AccountOption {
  id: string;
  username: string;
  status: string;
}

interface MediaOption {
  id: string;
  igMediaId: string;
  caption: string | null;
  mediaProductType: string | null;
}

interface ResourceOption {
  id: string;
  name: string;
  slug: string;
  fileName: string;
}

export interface AutomationInitialData {
  id?: string;
  name: string;
  connectionId: string;
  mediaId: string | null;
  igMediaId: string | null;
  status: "draft" | "active" | "paused";
  triggerType: "any_comment" | "keyword_comment" | "dm_keyword" | "multi_trigger";
  matchMode: "exact" | "contains" | "whole_word";
  logicalOperator: "OR" | "AND";
  caseSensitive: boolean;
  firstTimeCommenterOnly: boolean;
  ignoreOwnerComments: boolean;
  excludedUsernames: string[];
  keywords: Array<{
    keyword: string;
    resourceId?: string | null;
    customDmText?: string | null;
  }>;
  publicReplyEnabled: boolean;
  publicReplyTemplates: string[];
  dmMessageText: string;
  dmButtonLabel: string;
  dmButtonUrl: string;
  resourceIds: string[];
  fallbackDmText: string;
}

export function AutomationBuilder({
  initialData,
  preselectedMediaId,
}: {
  initialData?: AutomationInitialData;
  preselectedMediaId?: string | null;
}) {
  const router = useRouter();
  const { toast } = useApp();

  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [mediaList, setMediaList] = useState<MediaOption[]>([]);
  const [resources, setResources] = useState<ResourceOption[]>([]);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(initialData?.name || "Reel Comment to PDF");
  const [connectionId, setConnectionId] = useState(
    initialData?.connectionId || ""
  );
  const [selectedMediaId, setSelectedMediaId] = useState<string>(
    initialData?.mediaId || preselectedMediaId || ""
  );
  const [triggerType, setTriggerType] = useState<
    "any_comment" | "keyword_comment" | "dm_keyword" | "multi_trigger"
  >(initialData?.triggerType || "keyword_comment");
  const [matchMode, setMatchMode] = useState<"exact" | "contains" | "whole_word">(
    initialData?.matchMode || "contains"
  );
  const [logicalOperator, setLogicalOperator] = useState<"OR" | "AND">(
    initialData?.logicalOperator || "OR"
  );
  const [caseSensitive, setCaseSensitive] = useState(
    initialData?.caseSensitive || false
  );
  const [firstTimeCommenterOnly, setFirstTimeCommenterOnly] = useState(
    initialData?.firstTimeCommenterOnly || false
  );
  const [ignoreOwnerComments, setIgnoreOwnerComments] = useState(
    initialData?.ignoreOwnerComments ?? true
  );
  const [excludedInput, setExcludedInput] = useState(
    (initialData?.excludedUsernames || []).join(", ")
  );

  const [keywords, setKeywords] = useState<
    Array<{ keyword: string; resourceId?: string | null }>
  >(initialData?.keywords || [{ keyword: "GUIDE", resourceId: null }]);
  const [newKeyword, setNewKeyword] = useState("");

  const [publicReplyEnabled, setPublicReplyEnabled] = useState(
    initialData?.publicReplyEnabled ?? true
  );
  const [publicReplyText, setPublicReplyText] = useState(
    (initialData?.publicReplyTemplates || [
      "Check your DM! I just sent you the link.",
    ]).join("\n")
  );

  const [dmMessageText, setDmMessageText] = useState(
    initialData?.dmMessageText ||
      "Hey {{username}}! Thanks for commenting.\n\nHere is your free resource. Let me know if you have any questions!"
  );
  const [dmButtonLabel, setDmButtonLabel] = useState(
    initialData?.dmButtonLabel || ""
  );
  const [dmButtonUrl, setDmButtonUrl] = useState(
    initialData?.dmButtonUrl || ""
  );
  const [selectedResourceIds, setSelectedResourceIds] = useState<string[]>(
    initialData?.resourceIds || []
  );
  const [fallbackDmText, setFallbackDmText] = useState(
    initialData?.fallbackDmText || ""
  );
  const [status, setStatus] = useState<"draft" | "active" | "paused">(
    initialData?.status || "active"
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/instagram/accounts").then((r) => r.json()),
      fetch("/api/media").then((r) => r.json()),
      fetch("/api/resources").then((r) => r.json()),
    ]).then(([accData, medData, resData]) => {
      const accs = accData.accounts || [];
      setAccounts(accs);
      if (!connectionId && accs[0]) {
        setConnectionId(accs[0].id);
      }
      setMediaList(medData.media || []);
      setResources(resData.resources || []);
    });
  }, [connectionId]);

  const addKeyword = () => {
    const kw = newKeyword.trim();
    if (!kw) return;
    setKeywords((prev) => [...prev, { keyword: kw, resourceId: null }]);
    setNewKeyword("");
  };

  const handleSave = async (targetStatus: "draft" | "active" | "paused") => {
    if (!connectionId) {
      toast({
        title: "Connect Instagram first",
        description: "Go to Integrations to connect your account or enable Simulation Mode.",
        variant: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const selectedMedia = mediaList.find((m) => m.id === selectedMediaId);
      const payload = {
        name,
        connectionId,
        mediaId: selectedMedia ? selectedMedia.id : null,
        igMediaId: selectedMedia ? selectedMedia.igMediaId : null,
        status: targetStatus,
        triggerType,
        matchMode,
        logicalOperator,
        caseSensitive,
        firstTimeCommenterOnly,
        ignoreOwnerComments,
        excludedUsernames: excludedInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        keywords: triggerType === "any_comment" ? [] : keywords,
        publicReplyEnabled,
        publicReplyTemplates: publicReplyText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        dmMessageText,
        dmButtonLabel: dmButtonLabel.trim() || null,
        dmButtonUrl: dmButtonUrl.trim() || null,
        resourceIds: selectedResourceIds,
        fallbackDmText: fallbackDmText.trim() || null,
      };

      const url = initialData?.id
        ? `/api/automations/${initialData.id}`
        : "/api/automations";
      const method = initialData?.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Save failed", description: data.error, variant: "error" });
        return;
      }

      toast({
        title:
          targetStatus === "active"
            ? "Automation activated"
            : "Automation saved",
        variant: "success",
      });
      router.push("/dashboard/automations");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const attachedPreview = resources.filter((r) =>
    selectedResourceIds.includes(r.id)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left 2 Columns: Builder Steps */}
      <div className="lg:col-span-2 space-y-5">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">1. Basics & Target Media</h2>
            <Badge variant="indigo">Step 1-2</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                Automation Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. GUIDE Reel PDF"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Instagram Account
              </label>
              <select
                value={connectionId}
                onChange={(e) => setConnectionId(e.target.value)}
                className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-sm"
              >
                {accounts.length === 0 && (
                  <option value="">No connected accounts</option>
                )}
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    @{a.username} ({a.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Select Reel or Post
            </label>
            <select
              value={selectedMediaId}
              onChange={(e) => setSelectedMediaId(e.target.value)}
              className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-sm"
            >
              <option value="">All Reels & Posts (or Incoming DM)</option>
              {mediaList.map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.mediaProductType || "MEDIA"}]{" "}
                  {(m.caption || m.igMediaId).slice(0, 70)}
                </option>
              ))}
            </select>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">2. Trigger & Conditions</h2>
            <Badge variant="indigo">Step 3-4</Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: "keyword_comment", label: "Comment Keyword" },
              { id: "any_comment", label: "Any Comment" },
              { id: "dm_keyword", label: "DM Keyword" },
              { id: "multi_trigger", label: "Multi-Trigger" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  setTriggerType(
                    t.id as
                      | "any_comment"
                      | "keyword_comment"
                      | "dm_keyword"
                      | "multi_trigger"
                  )
                }
                className={`p-2.5 rounded-md border text-xs font-medium text-left transition-colors ${
                  triggerType === t.id
                    ? "border-indigo-500 bg-indigo-500/10 text-indigo-400"
                    : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {triggerType !== "any_comment" && (
            <div className="space-y-3 pt-2">
              <div className="flex gap-2">
                <Input
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addKeyword();
                    }
                  }}
                  placeholder="Add keyword (e.g. GUIDE, NOTES, LINK)"
                />
                <Button type="button" variant="secondary" onClick={addKeyword}>
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {keywords.map((k, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-400"
                  >
                    {k.keyword}
                    <button
                      type="button"
                      onClick={() =>
                        setKeywords((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Match Mode
                  </label>
                  <select
                    value={matchMode}
                    onChange={(e) =>
                      setMatchMode(
                        e.target.value as "exact" | "contains" | "whole_word"
                      )
                    }
                    className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs"
                  >
                    <option value="contains">Contains keyword</option>
                    <option value="exact">Exact match</option>
                    <option value="whole_word">Whole word</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Multiple Keywords
                  </label>
                  <select
                    value={logicalOperator}
                    onChange={(e) =>
                      setLogicalOperator(e.target.value as "OR" | "AND")
                    }
                    className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs"
                  >
                    <option value="OR">Match ANY (OR)</option>
                    <option value="AND">Match ALL (AND)</option>
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={caseSensitive}
                      onChange={(e) => setCaseSensitive(e.target.checked)}
                    />
                    Case-sensitive
                  </label>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={ignoreOwnerComments}
                onChange={(e) => setIgnoreOwnerComments(e.target.checked)}
              />
              Ignore comments from my own account
            </label>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={firstTimeCommenterOnly}
                onChange={(e) => setFirstTimeCommenterOnly(e.target.checked)}
              />
              Only first-time commenters
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Exclude usernames (comma-separated)
            </label>
            <Input
              value={excludedInput}
              onChange={(e) => setExcludedInput(e.target.value)}
              placeholder="spam_bot, competitor_handle"
            />
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              3. Public Comment Reply (Optional)
            </h2>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={publicReplyEnabled}
                onChange={(e) => setPublicReplyEnabled(e.target.checked)}
              />
              Enable public reply
            </label>
          </div>
          {publicReplyEnabled && (
            <div>
              <label className="block text-xs text-zinc-500 mb-1.5">
                One reply template per line (randomly selected per comment):
              </label>
              <textarea
                rows={3}
                value={publicReplyText}
                onChange={(e) => setPublicReplyText(e.target.value)}
                className="w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              4. Private DM & Attached Resources
            </h2>
            <Badge variant="indigo">Step 6-7</Badge>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              DM Message (supports <code>{"{{username}}"}</code>)
            </label>
            <textarea
              rows={5}
              value={dmMessageText}
              onChange={(e) => setDmMessageText(e.target.value)}
              className="w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">
              Attach PDFs / Files / Tracked Links
            </label>
            {resources.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No uploaded resources yet. Upload PDFs in{" "}
                <span className="text-indigo-400">Files &amp; Resources</span>.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {resources.map((r) => {
                  const checked = selectedResourceIds.includes(r.id);
                  return (
                    <label
                      key={r.id}
                      className={`flex items-center gap-2 p-2.5 rounded-md border text-xs cursor-pointer ${
                        checked
                          ? "border-indigo-500 bg-indigo-500/10"
                          : "border-zinc-200 dark:border-zinc-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedResourceIds((prev) =>
                            e.target.checked
                              ? [...prev, r.id]
                              : prev.filter((id) => id !== r.id)
                          )
                        }
                      />
                      <FileText className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                      <span className="truncate">{r.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Optional Button Label (max 20 chars)
              </label>
              <Input
                maxLength={20}
                value={dmButtonLabel}
                onChange={(e) => setDmButtonLabel(e.target.value)}
                placeholder="Download PDF"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Optional Button URL
              </label>
              <Input
                value={dmButtonUrl}
                onChange={(e) => setDmButtonUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          {triggerType === "dm_keyword" && (
            <div>
              <label className="block text-xs font-medium mb-1">
                Default Fallback DM (if no keyword matches)
              </label>
              <Input
                value={fallbackDmText}
                onChange={(e) => setFallbackDmText(e.target.value)}
                placeholder="Reply GUIDE or NOTES to get the resources!"
              />
            </div>
          )}
        </Card>
      </div>

      {/* Right Column: Live Preview & Publish */}
      <div className="space-y-5">
        <Card className="p-5 space-y-4 sticky top-20">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              Live Preview
            </h3>
            <Badge variant={status === "active" ? "success" : "default"}>
              {status}
            </Badge>
          </div>

          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 space-y-3 text-xs">
            <div className="flex items-center gap-2 text-zinc-500">
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Instagram DM Preview</span>
            </div>
            <div className="rounded-lg bg-indigo-600 text-white p-3 whitespace-pre-wrap leading-relaxed">
              {dmMessageText.replace(/\{\{\s*username\s*\}\}/gi, "@creator")}
              {attachedPreview.length > 0 && (
                <div className="mt-2 pt-2 border-t border-indigo-400/30 space-y-1">
                  {attachedPreview.map((r) => (
                    <div key={r.id} className="underline text-[11px]">
                      {r.name}: /r/{r.slug}
                    </div>
                  ))}
                </div>
              )}
              {dmButtonLabel && (
                <div className="mt-2 rounded bg-white/15 py-1.5 text-center font-medium">
                  {dmButtonLabel}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <Button
              disabled={saving}
              onClick={() => {
                setStatus("active");
                handleSave("active");
              }}
              className="w-full"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Activate Automation
            </Button>
            <Button
              disabled={saving}
              variant="secondary"
              onClick={() => {
                setStatus("draft");
                handleSave("draft");
              }}
              className="w-full"
            >
              Save as Draft
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
