"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Download,
  RefreshCw,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  Search,
  Send,
  CheckCheck,
  Eye,
  XCircle,
  MousePointerClick,
  MessageSquareReply,
  ExternalLink,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TrackingFunnelChart } from "@/components/DashboardCharts";
import {
  CampaignStatusBadge,
  MessageStatusBadge,
} from "@/components/StatusBadge";
import type { Campaign, CampaignMessage, CampaignStats } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

interface DetailResponse {
  campaign: Campaign;
  messages: CampaignMessage[];
  stats: CampaignStats;
}

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params?.id || "";

  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    if (!campaignId) return;
    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as DetailResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 3000);
    return () => clearInterval(timer);
  }, [load]);

  async function triggerAction(action: "pause" | "send" | "retry_failed") {
    setActionBusy(true);
    try {
      await fetch(`/api/campaigns/${campaignId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      await load();
    } finally {
      setActionBusy(false);
    }
  }

  async function simulateMessage(
    messageId: string,
    type: "delivered" | "read" | "failed" | "reply"
  ) {
    await fetch("/api/webhooks/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, type }),
    });
    await load();
  }

  const filteredMessages = useMemo(() => {
    const msgs = data?.messages || [];
    return msgs.filter((m) => {
      if (statusFilter === "replied" && !m.repliedAt) return false;
      if (statusFilter === "clicked" && !(m.clickedAt || m.clickCount > 0)) return false;
      if (
        !["all", "replied", "clicked"].includes(statusFilter) &&
        m.status !== statusFilter
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          m.recipientName.toLowerCase().includes(q) ||
          m.recipientPhone.includes(q) ||
          (m.wamid || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, statusFilter, query]);

  const campaign = data?.campaign;
  const stats = data?.stats;

  return (
    <AppShell
      title={campaign?.name || "Campaign Tracking"}
      subtitle={
        campaign
          ? `Template: ${campaign.templateName} • Created ${formatDateTime(campaign.createdAt)}`
          : "Loading detailed message-level tracking..."
      }
      action={
        campaign ? (
          <div className="flex items-center gap-2">
            {campaign.status === "sending" && (
              <button
                onClick={() => void triggerAction("pause")}
                disabled={actionBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-orange-200 bg-orange-50 text-orange-700 text-xs font-semibold"
              >
                <PauseCircle className="w-4 h-4" />
                Pause
              </button>
            )}
            {(campaign.status === "draft" || campaign.status === "paused") && (
              <button
                onClick={() => void triggerAction("send")}
                disabled={actionBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
              >
                <PlayCircle className="w-4 h-4" />
                Dispatch
              </button>
            )}
            {stats && stats.failed > 0 && (
              <button
                onClick={() => void triggerAction("retry_failed")}
                disabled={actionBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Failed ({stats.failed})
              </button>
            )}
            <a
              href={`/api/campaigns/${campaign.id}/export`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </a>
          </div>
        ) : undefined
      }
    >
      {loading && !data ? (
        <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : !campaign || !stats ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">Campaign not found.</p>
          <Link
            href="/campaigns"
            className="inline-flex items-center gap-1.5 mt-3 text-xs font-semibold text-emerald-700"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Campaigns
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/campaigns"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" /> Back to all campaigns
            </Link>
            <div className="flex items-center gap-2">
              <CampaignStatusBadge status={campaign.status} />
              <button
                onClick={() => void load()}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 bg-white"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Auto-refreshing
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              { label: "Sent", value: stats.sent, sub: `of ${stats.total}`, icon: Send, cls: "text-sky-700" },
              { label: "Delivered", value: stats.delivered, sub: `${stats.deliveryRate}%`, icon: CheckCheck, cls: "text-emerald-700" },
              { label: "Read", value: stats.read, sub: `${stats.readRate}%`, icon: Eye, cls: "text-blue-700" },
              { label: "Clicked", value: stats.clicked, sub: `${stats.clickRate}% CTR`, icon: MousePointerClick, cls: "text-violet-700" },
              { label: "Replied", value: stats.replied, sub: `${stats.replyRate}%`, icon: MessageSquareReply, cls: "text-amber-600" },
              { label: "Failed", value: stats.failed, sub: `${stats.failureRate}%`, icon: XCircle, cls: "text-rose-600" },
            ].map((k) => (
              <div
                key={k.label}
                className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs"
              >
                <div className="flex items-center justify-between text-slate-500 text-[11px] font-semibold uppercase">
                  <span>{k.label}</span>
                  <k.icon className={`w-3.5 h-3.5 ${k.cls}`} />
                </div>
                <p className={`text-2xl font-bold mt-1 tabular-nums ${k.cls}`}>
                  {k.value}
                </p>
                <p className="text-[11px] text-slate-500">{k.sub}</p>
              </div>
            ))}
          </div>

          {/* Funnel & Campaign Info */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Campaign Funnel Breakdown
              </h2>
              <TrackingFunnelChart stats={stats} />
            </div>
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Broadcast Details
                </h2>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {campaign.templateBody}
                </div>
                <dl className="grid grid-cols-2 gap-y-2.5 text-xs pt-2">
                  <dt className="text-slate-500">Language</dt>
                  <dd className="font-mono text-slate-800">{campaign.templateLanguage}</dd>
                  <dt className="text-slate-500">Started</dt>
                  <dd className="text-slate-800">{formatDateTime(campaign.startedAt)}</dd>
                  <dt className="text-slate-500">Completed</dt>
                  <dd className="text-slate-800">{formatDateTime(campaign.completedAt)}</dd>
                  <dt className="text-slate-500">Tracked URL</dt>
                  <dd className="text-violet-700 truncate">
                    {campaign.trackedTargetUrl ? (
                      <a
                        href={campaign.trackedTargetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        Link <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      "—"
                    )}
                  </dd>
                </dl>
              </div>
              <p className="text-[11px] text-slate-400 mt-4 pt-3 border-t border-slate-100">
                Tip: Test tracked link redirects by visiting <code className="bg-slate-100 px-1 rounded">/r/&lt;code&gt;</code> on any recipient row below.
              </p>
            </div>
          </div>

          {/* Recipient-Level Tracking Table */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "all", label: `All (${stats.total})` },
                  { key: "sent", label: "Sent" },
                  { key: "delivered", label: "Delivered" },
                  { key: "read", label: `Read (${stats.read})` },
                  { key: "clicked", label: `Clicked (${stats.clicked})` },
                  { key: "replied", label: `Replied (${stats.replied})` },
                  { key: "failed", label: `Failed (${stats.failed})` },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      statusFilter === f.key
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full lg:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search phone, name, wamid..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Sent / Delivered / Read</th>
                    <th className="px-4 py-3">Clicks</th>
                    <th className="px-4 py-3">Reply / Failure Detail</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMessages.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{m.recipientName}</p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          +{m.recipientPhone}
                        </p>
                        {m.wamid && (
                          <p className="text-[10px] text-slate-400 font-mono truncate max-w-[160px]" title={m.wamid}>
                            {m.wamid}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <MessageStatusBadge status={m.status} />
                      </td>
                      <td className="px-4 py-3 space-y-0.5 text-[11px] text-slate-600 tabular-nums">
                        <div>S: {formatDateTime(m.sentAt)}</div>
                        <div>D: {formatDateTime(m.deliveredAt)}</div>
                        <div className={m.readAt ? "text-blue-700 font-semibold" : ""}>
                          R: {formatDateTime(m.readAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {m.clickCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 font-semibold">
                            {m.clickCount} click{m.clickCount > 1 ? "s" : ""}
                          </span>
                        ) : campaign.trackedTargetUrl && m.trackingCode ? (
                          <a
                            href={`/r/${m.trackingCode}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-slate-400 hover:text-violet-600 underline"
                          >
                            Test link
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-[260px]">
                        {m.status === "failed" && m.errorTitle ? (
                          <p className="text-rose-700 leading-snug">
                            <span className="font-mono font-bold mr-1">
                              {m.errorCode}
                            </span>
                            {m.errorTitle}
                          </p>
                        ) : m.lastReplyText ? (
                          <p className="text-slate-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 leading-snug">
                            &ldquo;{m.lastReplyText}&rdquo;
                          </p>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1">
                          {m.status !== "read" && m.status !== "failed" && (
                            <button
                              onClick={() => void simulateMessage(m.id, "read")}
                              className="px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-semibold cursor-pointer"
                              title="Simulate read receipt"
                            >
                              Mark Read
                            </button>
                          )}
                          {!m.repliedAt && m.status !== "failed" && (
                            <button
                              onClick={() => void simulateMessage(m.id, "reply")}
                              className="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10px] font-semibold cursor-pointer"
                              title="Simulate customer reply"
                            >
                              +Reply
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredMessages.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        No recipients match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
