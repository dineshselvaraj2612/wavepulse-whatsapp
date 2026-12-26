"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Send,
  CheckCheck,
  Eye,
  XCircle,
  MessageSquareReply,
  MousePointerClick,
  ArrowUpRight,
  RefreshCw,
  Activity,
  Users,
  FileText,
  Sparkles,
  Megaphone,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  DeliveryActivityChart,
  TrackingFunnelChart,
} from "@/components/DashboardCharts";
import { CampaignStatusBadge } from "@/components/StatusBadge";
import type { DashboardSummary, SafeWorkspace } from "@/lib/types";
import { formatRelativeTime } from "@/lib/utils";

type DashboardResponse = DashboardSummary & { workspace: SafeWorkspace };

export default function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as DashboardResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    const timer = setInterval(() => {
      void loadDashboard();
    }, 5000);
    return () => clearInterval(timer);
  }, [loadDashboard]);

  async function simulateEvent(type: "read" | "reply" | "failed") {
    setSimulating(type);
    try {
      await fetch("/api/webhooks/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      await loadDashboard();
    } finally {
      setSimulating(null);
    }
  }

  const stats = data?.stats;

  const kpis = [
    {
      label: "Messages Sent",
      value: stats?.sent ?? 0,
      sub: `${stats?.queued ?? 0} queued`,
      icon: Send,
      color: "text-sky-600 bg-sky-50 border-sky-200",
    },
    {
      label: "Delivered",
      value: stats?.delivered ?? 0,
      sub: `${stats?.deliveryRate ?? 0}% delivery rate`,
      icon: CheckCheck,
      color: "text-emerald-600 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Read Receipts",
      value: stats?.read ?? 0,
      sub: `${stats?.readRate ?? 0}% read rate`,
      icon: Eye,
      color: "text-blue-600 bg-blue-50 border-blue-200",
    },
    {
      label: "Link Clicks",
      value: stats?.clicked ?? 0,
      sub: `${stats?.clickRate ?? 0}% CTR (${stats?.totalClicks ?? 0} total)`,
      icon: MousePointerClick,
      color: "text-violet-600 bg-violet-50 border-violet-200",
    },
    {
      label: "Replies Received",
      value: stats?.replied ?? 0,
      sub: `${stats?.replyRate ?? 0}% reply rate`,
      icon: MessageSquareReply,
      color: "text-amber-600 bg-amber-50 border-amber-200",
    },
    {
      label: "Failed / Undelivered",
      value: stats?.failed ?? 0,
      sub: `${stats?.failureRate ?? 0}% error rate`,
      icon: XCircle,
      color: "text-rose-600 bg-rose-50 border-rose-200",
    },
  ];

  return (
    <AppShell
      title="Analytics & Live Tracking"
      subtitle="Real-time WhatsApp Cloud API delivery, read receipts, clicks, and replies"
    >
      {loading && !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Demo Simulator Strip */}
          {data?.workspace.mode === "demo" && (
            <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <p className="text-sm font-semibold">
                    Interactive Demo Mode Active
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Test live webhook updates instantly or launch a bulk campaign to watch sent → delivered → read receipts stream in.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  onClick={() => simulateEvent("read")}
                  disabled={Boolean(simulating)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-100 cursor-pointer"
                >
                  {simulating === "read" ? "..." : "Simulate Read"}
                </button>
                <button
                  onClick={() => simulateEvent("reply")}
                  disabled={Boolean(simulating)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 cursor-pointer"
                >
                  {simulating === "reply" ? "..." : "Simulate Reply"}
                </button>
                <button
                  onClick={() => simulateEvent("failed")}
                  disabled={Boolean(simulating)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 cursor-pointer"
                >
                  {simulating === "failed" ? "..." : "Simulate Failure"}
                </button>
              </div>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {kpi.label}
                    </p>
                    <p className="text-3xl font-bold text-slate-900 mt-1.5 tabular-nums">
                      {kpi.value.toLocaleString()}
                    </p>
                    <p className="text-xs font-medium text-slate-500 mt-1">
                      {kpi.sub}
                    </p>
                  </div>
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center ${kpi.color}`}
                  >
                    <kpi.icon className="w-5 h-5" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Secondary Quick Stats Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: "Total Campaigns",
                val: data?.totalCampaigns ?? 0,
                href: "/campaigns",
                icon: Megaphone,
              },
              {
                label: "Saved Contacts",
                val: data?.totalContacts ?? 0,
                sub: `${data?.optedOutContacts ?? 0} opted out`,
                href: "/contacts",
                icon: Users,
              },
              {
                label: "Approved Templates",
                val: data?.approvedTemplates ?? 0,
                href: "/templates",
                icon: FileText,
              },
              {
                label: "Unread Replies",
                val: data?.unreadInbox ?? 0,
                href: "/inbox",
                icon: MessageSquareReply,
              },
            ].map((s) => (
              <Link
                key={s.label}
                href={s.href}
                className="bg-white rounded-xl border border-slate-200/90 px-4 py-3 flex items-center justify-between hover:border-emerald-300 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <s.icon className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 truncate">
                      {s.label}
                    </p>
                    <p className="text-base font-bold text-slate-900 tabular-nums">
                      {s.val}
                      {s.sub && (
                        <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                          ({s.sub})
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 shrink-0" />
              </Link>
            ))}
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    7-Day Messaging &amp; Read Trend
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sent vs delivered vs read receipts across all campaigns
                  </p>
                </div>
                <button
                  onClick={() => void loadDashboard()}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  title="Refresh"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              {data && <DeliveryActivityChart data={data.dailySeries} />}
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-sm font-bold text-slate-900">
                  Conversion &amp; Delivery Funnel
                </h2>
                <p className="text-xs text-slate-500">
                  End-to-end breakdown from sent to replies and failures
                </p>
              </div>
              {stats && <TrackingFunnelChart stats={stats} />}
            </div>
          </div>

          {/* Recent Campaigns & Live Activity */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Recent Campaigns
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any campaign for recipient-level read receipts &amp; CSV export
                  </p>
                </div>
                <Link
                  href="/campaigns"
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                >
                  View all <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {!data || data.recentCampaigns.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No campaigns sent yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Launch your first bulk campaign to start tracking delivery and read rates.
                  </p>
                  <Link
                    href="/campaigns/new"
                    className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    Create Bulk Campaign
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-3">Campaign</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Sent</th>
                        <th className="px-4 py-3 text-right">Delivered</th>
                        <th className="px-4 py-3 text-right">Read</th>
                        <th className="px-4 py-3 text-right">Failed</th>
                        <th className="px-5 py-3">Read Progress</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentCampaigns.map((c) => {
                        const total = Math.max(1, c.stats.total);
                        const readPct = Math.round((c.stats.read / total) * 100);
                        const delivPct = Math.round(
                          ((c.stats.delivered - c.stats.read) / total) * 100
                        );
                        const failPct = Math.round((c.stats.failed / total) * 100);
                        return (
                          <tr
                            key={c.id}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="px-5 py-3.5">
                              <Link
                                href={`/campaigns/${c.id}`}
                                className="font-semibold text-slate-900 hover:text-emerald-700 block truncate max-w-[220px]"
                              >
                                {c.name}
                              </Link>
                              <span className="text-[11px] text-slate-400 font-mono">
                                {c.templateName}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <CampaignStatusBadge status={c.status} />
                            </td>
                            <td className="px-4 py-3.5 text-right font-medium text-slate-800 tabular-nums">
                              {c.stats.sent}
                            </td>
                            <td className="px-4 py-3.5 text-right font-medium text-emerald-700 tabular-nums">
                              {c.stats.delivered}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold text-blue-700 tabular-nums">
                              {c.stats.read}
                            </td>
                            <td className="px-4 py-3.5 text-right font-medium text-rose-600 tabular-nums">
                              {c.stats.failed}
                            </td>
                            <td className="px-5 py-3.5 min-w-[140px]">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden flex">
                                  <div
                                    style={{ width: `${readPct}%` }}
                                    className="bg-blue-500 h-full"
                                  />
                                  <div
                                    style={{ width: `${delivPct}%` }}
                                    className="bg-emerald-400 h-full"
                                  />
                                  <div
                                    style={{ width: `${failPct}%` }}
                                    className="bg-rose-400 h-full"
                                  />
                                </div>
                                <span className="text-[11px] font-semibold text-slate-600 tabular-nums w-8 text-right">
                                  {c.stats.readRate}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Live Webhook Events Feed */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Live Webhook Feed
                  </h2>
                </div>
                <Link
                  href="/settings"
                  className="text-xs font-medium text-slate-500 hover:text-emerald-700"
                >
                  Logs
                </Link>
              </div>
              <div className="p-4 space-y-2.5 flex-1 max-h-[360px] overflow-y-auto">
                {!data || data.recentEvents.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    Webhook delivery &amp; read receipts will appear here live.
                  </p>
                ) : (
                  data.recentEvents.map((ev) => {
                    const dot =
                      ev.status === "read"
                        ? "bg-blue-500"
                        : ev.status === "delivered"
                        ? "bg-emerald-500"
                        : ev.status === "failed"
                        ? "bg-rose-500"
                        : ev.status === "replied"
                        ? "bg-amber-500"
                        : ev.status === "clicked"
                        ? "bg-violet-500"
                        : "bg-sky-500";
                    return (
                      <div
                        key={ev.id}
                        className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50/80 border border-slate-100"
                      >
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dot}`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-slate-800 leading-snug break-words">
                            {ev.summary}
                          </p>
                          <p className="text-[10.5px] text-slate-400 mt-0.5">
                            {formatRelativeTime(ev.receivedAt)} • {ev.eventType}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
