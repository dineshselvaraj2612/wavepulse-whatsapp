"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  Webhook,
  Activity,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { QualityBadge } from "@/components/StatusBadge";
import type { SafeWorkspace, WebhookLog } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

export default function SettingsPage() {
  const [workspace, setWorkspace] = useState<SafeWorkspace | null>(null);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [origin, setOrigin] = useState("http://localhost:3000");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [simulating, setSimulating] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as {
      workspace: SafeWorkspace;
      recentEvents: WebhookLog[];
    };
    setWorkspace(json.workspace);
    setLogs(json.recentEvents || []);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin);
    void load();
  }, [load]);

  const webhookUrl = `${origin}/api/webhooks/whatsapp`;

  async function copy(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function verifyConnection() {
    setChecking(true);
    setNotice(null);
    try {
      const res = await fetch("/api/auth/me", { method: "PATCH" });
      const json = (await res.json()) as {
        workspace?: SafeWorkspace;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setNotice({ type: "err", text: json.error || "Health check failed." });
      } else {
        if (json.workspace) setWorkspace(json.workspace);
        setNotice({
          type: "ok",
          text: json.message || "Meta Cloud API connection verified.",
        });
      }
    } finally {
      setChecking(false);
    }
  }

  async function simulate(type: "delivered" | "read" | "reply" | "failed" | "opt_out") {
    setSimulating(true);
    try {
      const res = await fetch("/api/webhooks/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ type: "err", text: json.error || "Simulation failed." });
      } else {
        setNotice({
          type: "ok",
          text: `Simulated "${type.toUpperCase()}" webhook event.`,
        });
        await load();
      }
    } finally {
      setSimulating(false);
    }
  }

  async function resetDemo() {
    if (!confirm("Reset demo workspace back to fresh sample data?")) return;
    await fetch("/api/auth/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reset: true }),
    });
    setNotice({ type: "ok", text: "Demo workspace reset to initial seed data." });
    await load();
  }

  return (
    <AppShell
      title="Meta API & Webhooks"
      subtitle="Configure real-time delivered/read/reply webhook tracking and verify client credentials"
    >
      <div className="space-y-6">
        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
              notice.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {notice.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {notice.text}
          </div>
        )}

        {/* Connected Account Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {workspace?.businessName || "Connected Account"}
                </h2>
                <p className="text-xs text-slate-500">
                  {workspace?.mode === "live"
                    ? `Live Meta Graph API (${workspace.graphVersion})`
                    : "Interactive Demo Mode — no live Meta charges"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <QualityBadge rating={workspace?.qualityRating} />
              <button
                onClick={() => void verifyConnection()}
                disabled={checking}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
                Re-verify Connection
              </button>
            </div>
          </div>

          <dl className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <dt className="text-slate-500 font-medium">Phone Number ID</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-1">
                {workspace?.phoneNumberId || "—"}
              </dd>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <dt className="text-slate-500 font-medium">WABA ID</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-1">
                {workspace?.wabaId || "—"}
              </dd>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <dt className="text-slate-500 font-medium">Display Phone</dt>
              <dd className="font-semibold text-slate-900 mt-1">
                {workspace?.displayPhoneNumber || "—"}
              </dd>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <dt className="text-slate-500 font-medium">Access Token (Masked)</dt>
              <dd className="font-mono text-slate-700 mt-1">
                {workspace?.accessTokenMasked || "—"}
              </dd>
            </div>
          </dl>
        </div>

        {/* Webhook Setup Card */}
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Meta Webhook Endpoint Setup
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Paste these exact values into your client&apos;s{" "}
              <strong>Meta App Dashboard → WhatsApp → Configuration → Webhook</strong>{" "}
              and subscribe to the{" "}
              <code className="bg-slate-100 px-1 rounded">messages</code> field to
              receive live <strong>sent, delivered, read, failed, and reply</strong>{" "}
              events.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                  Callback URL
                </label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={webhookUrl}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono"
                  />
                  <button
                    onClick={() => void copy("url", webhookUrl)}
                    className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "url" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                  Verify Token
                </label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={workspace?.webhookVerifyToken || ""}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono"
                  />
                  <button
                    onClick={() =>
                      void copy("tok", workspace?.webhookVerifyToken || "")
                    }
                    className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "tok" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy
                  </button>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <strong>Note:</strong> Meta requires a publicly reachable{" "}
              <strong>HTTPS</strong> URL for live webhooks (when testing locally,
              expose port 3000 using ngrok or Cloudflare Tunnel, or deploy to Vercel/VPS).
            </p>
          </div>

          {/* Simulator & Maintenance */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Webhook Event Simulator
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Trigger synthetic webhook receipts against your latest campaign message
              to verify dashboard counters, read rates, opt-out blocking, and inbox alerts.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { key: "delivered", label: "Delivered ✓✓", cls: "bg-emerald-50 border-emerald-200 text-emerald-800" },
                { key: "read", label: "Read Receipt", cls: "bg-blue-50 border-blue-200 text-blue-800" },
                { key: "reply", label: "Inbound Reply", cls: "bg-amber-50 border-amber-200 text-amber-800" },
                { key: "failed", label: "Delivery Failure", cls: "bg-rose-50 border-rose-200 text-rose-800" },
                { key: "opt_out", label: "STOP Opt-Out", cls: "bg-slate-100 border-slate-300 text-slate-800" },
              ].map((b) => (
                <button
                  key={b.key}
                  disabled={simulating}
                  onClick={() =>
                    void simulate(
                      b.key as "delivered" | "read" | "reply" | "failed" | "opt_out"
                    )
                  }
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer ${b.cls}`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {workspace?.mode === "demo" && (
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  Want a clean slate? Reset the demo dataset.
                </p>
                <button
                  onClick={() => void resetDemo()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Demo Data
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Live Webhook Event Log */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Recent Webhook Event Log
            </h2>
            <button
              onClick={() => void load()}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
            {logs.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">
                No webhook events logged yet.
              </p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="px-5 py-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono uppercase font-bold">
                        {l.eventType}
                      </span>
                      <span className="text-xs font-semibold text-slate-800">
                        {l.summary}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(l.receivedAt)}
                    </span>
                  </div>
                  <pre className="text-[10.5px] bg-slate-950 text-emerald-300 rounded-lg p-2.5 overflow-x-auto max-h-28">
                    {JSON.stringify(l.payload, null, 2)}
                  </pre>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
