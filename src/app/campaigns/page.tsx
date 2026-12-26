"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Download,
  Trash2,
  ArrowRight,
  Megaphone,
  RefreshCw,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CampaignStatusBadge } from "@/components/StatusBadge";
import type { Campaign, CampaignStats } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

type CampaignWithStats = Campaign & { stats: CampaignStats };

export default function CampaignsListPage() {
  const [campaigns, setCampaigns] = useState<CampaignWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/campaigns", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { campaigns: CampaignWithStats[] };
      setCampaigns(json.campaigns || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 6000);
    return () => clearInterval(timer);
  }, [load]);

  const filtered = useMemo(() => {
    return campaigns.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.templateName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [campaigns, query, statusFilter]);

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete campaign "${name}" and all its tracking logs?`)) return;
    await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <AppShell
      title="Campaigns & Reports"
      subtitle="Monitor every bulk broadcast's sent, delivered, read, reply, click, and failure stats"
      action={
        <Link
          href="/campaigns/new"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Campaign
        </Link>
      }
    >
      <div className="space-y-5">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search campaign or template name..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="sending">Sending</option>
              <option value="completed">Completed</option>
              <option value="scheduled">Scheduled</option>
              <option value="draft">Draft</option>
              <option value="paused">Paused</option>
              <option value="failed">Failed</option>
            </select>
            <button
              onClick={() => void load()}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              title="Refresh campaigns"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Campaigns List */}
        {loading ? (
          <div className="space-y-3 animate-pulse">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-28 bg-white rounded-2xl border border-slate-200" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              No campaigns found
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Launch a bulk WhatsApp campaign to track delivery and read rates in real time.
            </p>
            <Link
              href="/campaigns/new"
              className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
            >
              <Plus className="w-4 h-4" /> Create First Campaign
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filtered.map((c) => {
              const total = Math.max(1, c.stats.total);
              const readW = (c.stats.read / total) * 100;
              const delivW = (Math.max(0, c.stats.delivered - c.stats.read) / total) * 100;
              const sentW = (Math.max(0, c.stats.sent - c.stats.delivered) / total) * 100;
              const failW = (c.stats.failed / total) * 100;

              return (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:shadow-md transition-shadow"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          href={`/campaigns/${c.id}`}
                          className="text-base font-bold text-slate-900 hover:text-emerald-700 truncate"
                        >
                          {c.name}
                        </Link>
                        <CampaignStatusBadge status={c.status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Template:{" "}
                        <span className="font-mono text-slate-700">{c.templateName}</span>
                        {" • "}
                        Created {formatDateTime(c.createdAt)}
                        {" • "}
                        {c.stats.total} recipients
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={`/api/campaigns/${c.id}/export`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </a>
                      <button
                        onClick={() => void handleDelete(c.id, c.name)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200"
                        title="Delete campaign"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <Link
                        href={`/campaigns/${c.id}`}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                      >
                        View Tracking
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-4 pt-4 border-t border-slate-100">
                    <div>
                      <p className="text-[11px] text-slate-500">Sent</p>
                      <p className="text-base font-bold text-slate-900 tabular-nums">
                        {c.stats.sent}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Delivered</p>
                      <p className="text-base font-bold text-emerald-700 tabular-nums">
                        {c.stats.delivered}{" "}
                        <span className="text-[11px] font-medium text-slate-400">
                          {c.stats.deliveryRate}%
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Read</p>
                      <p className="text-base font-bold text-blue-700 tabular-nums">
                        {c.stats.read}{" "}
                        <span className="text-[11px] font-medium text-slate-400">
                          {c.stats.readRate}%
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Clicked</p>
                      <p className="text-base font-bold text-violet-700 tabular-nums">
                        {c.stats.clicked}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Replied</p>
                      <p className="text-base font-bold text-amber-600 tabular-nums">
                        {c.stats.replied}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Failed</p>
                      <p className="text-base font-bold text-rose-600 tabular-nums">
                        {c.stats.failed}
                      </p>
                    </div>
                  </div>

                  {/* Stacked delivery bar */}
                  <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      style={{ width: `${readW}%` }}
                      className="bg-blue-500 h-full"
                      title={`Read: ${c.stats.read}`}
                    />
                    <div
                      style={{ width: `${delivW}%` }}
                      className="bg-emerald-500 h-full"
                      title={`Delivered (unread): ${Math.max(0, c.stats.delivered - c.stats.read)}`}
                    />
                    <div
                      style={{ width: `${sentW}%` }}
                      className="bg-sky-400 h-full"
                      title={`Sent (pending): ${Math.max(0, c.stats.sent - c.stats.delivered)}`}
                    />
                    <div
                      style={{ width: `${failW}%` }}
                      className="bg-rose-500 h-full"
                      title={`Failed: ${c.stats.failed}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
