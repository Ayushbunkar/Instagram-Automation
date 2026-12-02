"use client";

import React, { useEffect, useState, useCallback } from "react";
import { MessageSquare, Send, UserCheck, Search } from "lucide-react";
import {
  Card,
  Badge,
  Button,
  Input,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { formatRelativeTime } from "@/lib/utils";

interface Conversation {
  id: string;
  igParticipantId: string;
  participantUsername: string | null;
  status: string;
  source: string;
  unreadCount: number;
  humanHandoff: boolean;
  lastMessagePreview: string | null;
  lastMessageAt: string;
}

interface MessageItem {
  id: string;
  direction: string;
  senderType: string;
  text: string;
  isHistorical: boolean;
  createdAt: string;
}

export default function InboxPage() {
  const { toast } = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(
    async (convId?: string | null) => {
      const params = new URLSearchParams({ status: statusFilter });
      if (convId) params.set("conversationId", convId);
      const res = await fetch(`/api/inbox?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setConversations(d.conversations || []);
        setActiveId(d.activeConversationId);
        setMessages(d.messages || []);
      }
      setLoading(false);
    },
    [statusFilter]
  );

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ status: statusFilter });
    if (activeId) params.set("conversationId", activeId);
    fetch(`/api/inbox?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) {
          setConversations(d.conversations || []);
          setActiveId(d.activeConversationId);
          setMessages(d.messages || []);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectConversation = async (id: string) => {
    setActiveId(id);
    await fetch(`/api/inbox/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markRead: true }),
    });
    load(id);
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !replyText.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/inbox/${activeId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: replyText.trim() }),
      });
      const d = await res.json();
      if (res.ok) {
        setReplyText("");
        toast({
          title: d.simulated ? "Simulated reply recorded" : "Reply sent",
          variant: "success",
        });
        load(activeId);
      } else {
        toast({ title: "Send failed", description: d.error, variant: "error" });
      }
    } finally {
      setSending(false);
    }
  };

  const updateStatus = async (status: string, humanHandoff?: boolean) => {
    if (!activeId) return;
    await fetch(`/api/inbox/${activeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, humanHandoff }),
    });
    toast({ title: "Conversation updated", variant: "success" });
    load(activeId);
  };

  const filtered = conversations.filter((c) =>
    (c.participantUsername || c.igParticipantId)
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Inbox</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Webhook-captured Instagram DM conversations and automation replies.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {["all", "open", "pending", "resolved"].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize border ${
                statusFilter === s
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "border-zinc-200 dark:border-zinc-800 text-zinc-500"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-[460px] w-full" />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No conversations yet"
          description="Incoming Instagram DMs received through webhooks will appear here in real time."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[500px]">
          <Card className="p-3 flex flex-col gap-3">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="pl-8"
              />
            </div>
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 overflow-y-auto max-h-[430px]">
              {filtered.map((c) => (
                <button
                  key={c.id}
                  onClick={() => selectConversation(c.id)}
                  className={`w-full text-left p-2.5 rounded-md transition-colors ${
                    c.id === activeId
                      ? "bg-indigo-500/10"
                      : "hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      @{c.participantUsername || c.igParticipantId}
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      {formatRelativeTime(c.lastMessageAt)}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 truncate mt-0.5">
                    {c.lastMessagePreview || "No messages"}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <Badge variant="default" className="text-[10px]">
                      {c.status}
                    </Badge>
                    <Badge variant="indigo" className="text-[10px]">
                      {c.source}
                    </Badge>
                    {c.unreadCount > 0 && (
                      <Badge variant="danger" className="text-[10px]">
                        {c.unreadCount} new
                      </Badge>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </Card>

          <Card className="lg:col-span-2 flex flex-col justify-between p-4">
            {activeConv ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200 dark:border-zinc-800">
                  <div>
                    <h2 className="text-sm font-semibold">
                      @{activeConv.participantUsername || activeConv.igParticipantId}
                    </h2>
                    <p className="text-[11px] text-zinc-500">
                      Captured via {activeConv.source} • Status: {activeConv.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        updateStatus("assigned", !activeConv.humanHandoff)
                      }
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      {activeConv.humanHandoff ? "Handoff Active" : "Human Handoff"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => updateStatus("resolved")}
                    >
                      Resolve
                    </Button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto py-4 space-y-3 max-h-[340px]">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        m.direction === "outbound" ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[80%] rounded-lg px-3 py-2 text-xs whitespace-pre-wrap ${
                          m.direction === "outbound"
                            ? "bg-indigo-600 text-white"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                        }`}
                      >
                        {m.text}
                      </div>
                      <span className="text-[10px] text-zinc-400 mt-1">
                        {m.senderType === "automation"
                          ? "Automated"
                          : m.senderType === "human"
                            ? "Agent"
                            : "User"}{" "}
                        • {formatRelativeTime(m.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleReply}
                  className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex gap-2"
                >
                  <Input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a manual reply (within Meta messaging window)..."
                  />
                  <Button type="submit" disabled={sending}>
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </Button>
                </form>
              </>
            ) : (
              <p className="text-xs text-zinc-500 m-auto">
                Select a conversation to view messages.
              </p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
