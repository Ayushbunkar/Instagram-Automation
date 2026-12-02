"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  FolderOpen,
  Upload,
  Link2,
  Copy,
  Trash2,
  FileText,
  Loader2,
} from "lucide-react";
import {
  Card,
  Badge,
  Button,
  Input,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { formatBytes } from "@/lib/utils";

interface ResourceItem {
  id: string;
  name: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  slug: string;
  storageProvider: string;
  externalUrl: string | null;
  downloadCount: number;
  createdAt: string;
}

export default function FilesPage() {
  const { toast } = useApp();
  const [items, setItems] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/resources");
      if (res.ok) {
        const d = await res.json();
        setItems(d.resources || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/resources")
      .then((r) => (r.ok ? r.json() : { resources: [] }))
      .then((d) => {
        if (!cancelled) setItems(d.resources || []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", file.name);
      const res = await fetch("/api/resources", {
        method: "POST",
        body: formData,
      });
      const d = await res.json();
      if (res.ok) {
        toast({ title: "Resource uploaded", variant: "success" });
        load();
      } else {
        toast({ title: "Upload failed", description: d.error, variant: "error" });
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleAddExternal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkName.trim() || !linkUrl.trim()) return;
    setUploading(true);
    try {
      const res = await fetch("/api/resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: linkName, externalUrl: linkUrl }),
      });
      if (res.ok) {
        toast({ title: "Tracked link added", variant: "success" });
        setLinkName("");
        setLinkUrl("");
        load();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/resources/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Resource deleted", variant: "info" });
      load();
    }
  };

  const copyTrackedUrl = (slug: string) => {
    const url = `${window.location.origin}/r/${slug}`;
    navigator.clipboard.writeText(url);
    toast({ title: "Tracked link copied", description: url, variant: "success" });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Files &amp; Resources
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Upload PDFs, guides, or add external links (Google Drive, GitHub) with
          click tracking.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Upload className="h-4 w-4 text-indigo-500" />
            Upload File (PDF, Image, ZIP, Doc up to 10MB)
          </h2>
          <label className="flex flex-col items-center justify-center rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 p-6 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
            ) : (
              <Upload className="h-5 w-5 text-zinc-400" />
            )}
            <span className="text-xs font-medium mt-2">
              Click to select PDF or document
            </span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.zip,.txt,.doc,.docx"
              onChange={handleFileUpload}
              disabled={uploading}
            />
          </label>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Link2 className="h-4 w-4 text-emerald-500" />
            Add Tracked External URL
          </h2>
          <form onSubmit={handleAddExternal} className="space-y-3">
            <Input
              value={linkName}
              onChange={(e) => setLinkName(e.target.value)}
              placeholder="Resource name (e.g. GitHub Repo)"
              required
            />
            <Input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://github.com/..."
              required
            />
            <Button type="submit" size="sm" disabled={uploading}>
              Add Tracked Link
            </Button>
          </form>
        </Card>
      </div>

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No resources yet"
          description="Upload a PDF guide or add an external URL to attach to your DM automations."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <Card
              key={item.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-md bg-indigo-500/10 flex items-center justify-center text-indigo-500 shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {item.name}
                    </span>
                    <Badge variant="default">{item.storageProvider}</Badge>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {item.sizeBytes > 0 ? formatBytes(item.sizeBytes) : "External Link"} •{" "}
                    {item.downloadCount} clicks/downloads
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => copyTrackedUrl(item.slug)}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Link
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDelete(item.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
