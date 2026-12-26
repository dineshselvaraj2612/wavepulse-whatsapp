"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Radio,
  ShieldCheck,
  CheckCheck,
  BarChart3,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  Loader2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Webhook,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [webhookVerifyToken, setWebhookVerifyToken] = useState("");
  const [graphVersion, setGraphVersion] = useState("v21.0");
  const [showToken, setShowToken] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          phoneNumberId,
          wabaId,
          accessToken,
          webhookVerifyToken: webhookVerifyToken || undefined,
          graphVersion,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to verify credentials with Meta API.");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while verifying Meta API credentials.");
      setLoading(false);
    }
  }

  async function handleDemo() {
    setError("");
    setDemoLoading(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: false }),
      });
      if (!res.ok) {
        setError("Failed to launch demo workspace.");
        setDemoLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Failed to launch demo workspace.");
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50">
      {/* Left Marketing / Selling Showcase */}
      <div className="lg:col-span-5 bg-[#0b1220] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-600/30">
              <Radio className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xl font-bold tracking-tight">WavePulse</p>
              <p className="text-xs text-emerald-400 font-medium">
                Official WhatsApp Cloud API Platform
              </p>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Bulk WhatsApp Sending &{" "}
            <span className="text-emerald-400">Live Read Tracking</span> —
            powered by each client&apos;s own Meta API.
          </h1>
          <p className="mt-4 text-slate-300 text-sm sm:text-base leading-relaxed">
            Built to sell as your own SaaS. Clients log in with their official
            WhatsApp Business Cloud API credentials, launch approved template
            campaigns, and track every single send, delivery, read receipt,
            reply, failure, and link click in real time.
          </p>

          <div className="mt-9 space-y-4">
            {[
              {
                icon: CheckCheck,
                title: "Exact Sent, Delivered & Read Tracking",
                desc: "Official Meta webhook status receipts with per-recipient timestamps and failure codes.",
              },
              {
                icon: BarChart3,
                title: "Campaign Funnel & Link Click CTR",
                desc: "Auto-generated tracked redirect links, reply rates, CSV export reports, and retry failed.",
              },
              {
                icon: ShieldCheck,
                title: "Client-Owned Credentials & Isolation",
                desc: "Each workspace isolates its contacts, templates, campaigns, and encrypted Meta token.",
              },
              {
                icon: Webhook,
                title: "Auto Opt-Out & Shared Reply Inbox",
                desc: "Incoming STOP keywords automatically suppress future bulk sends for Meta compliance.",
              },
            ].map((item) => (
              <div key={item.title} className="flex gap-3.5 items-start">
                <div className="w-8 h-8 rounded-lg bg-slate-800/90 border border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <item.icon className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Graph API v21.0 Ready</span>
          <span>Multi-Tenant Workspace Architecture</span>
        </div>
      </div>

      {/* Right Client Meta Login Panel */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-lg">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-200/50 p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Connect Meta API Account
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Enter your client&apos;s official WhatsApp Cloud API credentials to start sending and tracking.
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5 text-emerald-600" />
              </div>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex gap-2.5 items-start">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleConnect} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Business / Client Name
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., Apex Retail Store"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone Number ID
                  </label>
                  <input
                    type="text"
                    required
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value.replace(/\s/g, ""))}
                    placeholder="109876543210987"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    WhatsApp Business Account ID
                  </label>
                  <input
                    type="text"
                    required
                    value={wabaId}
                    onChange={(e) => setWabaId(e.target.value.replace(/\s/g, ""))}
                    placeholder="209876543210987"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Permanent System User Access Token
                </label>
                <div className="relative">
                  <input
                    type={showToken ? "text" : "password"}
                    required
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value.trim())}
                    placeholder="EAAGm0PX4ZCps..."
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle token visibility"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Encrypted server-side with AES-256-GCM and never exposed back to the browser.
                </p>
              </div>

              {/* Advanced options */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  {showAdvanced ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  Optional Webhook & API Version Settings
                </button>
                {showAdvanced && (
                  <div className="mt-3 grid sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Webhook Verify Token
                      </label>
                      <input
                        type="text"
                        value={webhookVerifyToken}
                        onChange={(e) => setWebhookVerifyToken(e.target.value)}
                        placeholder="Auto-generated if empty"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Graph API Version
                      </label>
                      <input
                        type="text"
                        value={graphVersion}
                        onChange={(e) => setGraphVersion(e.target.value)}
                        placeholder="v21.0"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying with Meta Graph API...
                  </>
                ) : (
                  <>
                    Verify &amp; Launch Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-3 text-slate-400 font-medium">
                  Or preview before connecting
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDemo}
              disabled={demoLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {demoLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300" />
              )}
              Launch Interactive Demo Workspace
            </button>

            {/* Where to find credentials */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-medium text-emerald-700 hover:text-emerald-800"
              >
                <span>Where do clients find their Meta API credentials?</span>
                {showHelp ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
              {showHelp && (
                <ol className="mt-3 space-y-1.5 text-xs text-slate-600 list-decimal list-inside bg-emerald-50/60 border border-emerald-100 rounded-xl p-3.5 leading-relaxed">
                  <li>
                    Go to <strong>developers.facebook.com</strong> → open your App →{" "}
                    <strong>WhatsApp → API Setup</strong>.
                  </li>
                  <li>
                    Copy your <strong>Phone number ID</strong> and{" "}
                    <strong>WhatsApp Business Account ID</strong>.
                  </li>
                  <li>
                    In <strong>Meta Business Settings → System Users</strong>,
                    generate a permanent token with{" "}
                    <code className="bg-white px-1 rounded text-[11px]">
                      whatsapp_business_messaging
                    </code>{" "}
                    and{" "}
                    <code className="bg-white px-1 rounded text-[11px]">
                      whatsapp_business_management
                    </code>{" "}
                    permissions.
                  </li>
                  <li>
                    After logging in, copy the Callback URL from{" "}
                    <strong>Meta API &amp; Webhooks</strong> to receive live
                    delivered/read/reply webhooks.
                  </li>
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
