"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Send,
  MessageSquare,
  ShieldBan,
  Megaphone,
  Loader2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import type { InboxMessage } from "@/lib/types";
import { formatDateTime, formatRelativeTime } from "@/lib/utils";

interface Thread {
  phone: string;
  contactName: string;
  lastMessage: string;
  lastTimestamp: string;
  unreadCount: number;
  optedOut: boolean;
  campaignName?: string;
  messages: InboxMessage[];
}

export default function InboxPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedPhone, setSelectedPhone] = useState<string>("");
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/inbox", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { threads: Thread[] };
      setThreads(json.threads || []);
      setSelectedPhone((prev) => prev || json.threads?.[0]?.phone || "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);

  const activeThread = threads.find((t) => t.phone === selectedPhone) || null;

  async function selectThread(phone: string) {
    setSelectedPhone(phone);
    await fetch("/api/inbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    setThreads((prev) =>
      prev.map((t) => (t.phone === phone ? { ...t, unreadCount: 0 } : t))
    );
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: activeThread.phone,
          contactName: activeThread.contactName,
          text: replyText.trim(),
        }),
      });
      if (res.ok) {
        setReplyText("");
        await load();
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <AppShell
      title="Shared Inbox & Replies"
      subtitle="View incoming customer replies linked to campaigns and respond within Meta's 24-hour window"
    >
      {loading ? (
        <div className="h-[520px] rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : threads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center">
          <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">No replies yet</p>
          <p className="text-xs text-slate-500 mt-1">
            When recipients reply to your campaigns via WhatsApp webhooks, conversations appear here automatically.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden grid lg:grid-cols-12 h-[calc(100vh-180px)] min-h-[500px]">
          {/* Threads Sidebar */}
          <div className="lg:col-span-4 border-r border-slate-200 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold uppercase tracking-wide text-slate-500">
              Conversations ({threads.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {threads.map((t) => (
                <button
                  key={t.phone}
                  type="button"
                  onClick={() => void selectThread(t.phone)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    t.phone === selectedPhone
                      ? "bg-emerald-50/80 border-l-4 border-emerald-600"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {t.contactName}
                        </p>
                        {t.optedOut && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-bold">
                            STOP
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-slate-400">
                        +{t.phone}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-slate-400">
                        {formatRelativeTime(t.lastTimestamp)}
                      </p>
                      {t.unreadCount > 0 && (
                        <span className="inline-flex items-center justify-center mt-1 w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                          {t.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 truncate mt-1.5">
                    {t.lastMessage}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Chat Pane */}
          <div className="lg:col-span-8 flex flex-col overflow-hidden">
            {activeThread ? (
              <>
                <div className="px-5 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {activeThread.contactName}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      +{activeThread.phone}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeThread.campaignName && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium">
                        <Megaphone className="w-3 h-3" />
                        {activeThread.campaignName}
                      </span>
                    )}
                    {activeThread.optedOut && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                        <ShieldBan className="w-3 h-3" /> Opted Out
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex-1 wa-chat-bg p-5 overflow-y-auto space-y-3">
                  {activeThread.messages.map((m) => {
                    const isOut = m.direction === "outbound";
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isOut ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-xl px-3.5 py-2.5 shadow-sm text-sm ${
                            isOut
                              ? "bg-[#d9fdd3] text-slate-900 rounded-tr-none"
                              : "bg-white text-slate-900 rounded-tl-none"
                          }`}
                        >
                          <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                          <p className="text-[10px] text-slate-500 text-right mt-1">
                            {formatDateTime(m.timestamp)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleSendReply}
                  className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2.5"
                >
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type a reply (free-form within Meta 24h customer care window)..."
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    Send
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
                Select a conversation
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
