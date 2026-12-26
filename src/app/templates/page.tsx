"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  Plus,
  X,
  FileText,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TemplateStatusBadge } from "@/components/StatusBadge";
import { WhatsAppPreview } from "@/components/WhatsAppPreview";
import type { MessageTemplate, SafeWorkspace, TemplateCategory } from "@/lib/types";
import { formatDateTime, getSampleVariables, renderTemplateBody } from "@/lib/utils";

export default function TemplatesPage() {
  const [workspace, setWorkspace] = useState<SafeWorkspace | null>(null);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [selected, setSelected] = useState<MessageTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState<TemplateCategory>("MARKETING");
  const [language, setLanguage] = useState("en_US");
  const [headerText, setHeaderText] = useState("");
  const [bodyText, setBodyText] = useState(
    "Hi {{1}}, enjoy our latest offer using code {{2}} before {{3}}!"
  );
  const [footerText, setFooterText] = useState("Reply STOP to unsubscribe");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [meRes, tplRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/templates", { cache: "no-store" }),
      ]);
      if (meRes.ok) {
        const me = (await meRes.json()) as { workspace: SafeWorkspace };
        setWorkspace(me.workspace);
      }
      if (tplRes.ok) {
        const json = (await tplRes.json()) as { templates: MessageTemplate[] };
        setTemplates(json.templates || []);
        setSelected((prev) => prev || json.templates?.[0] || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSync() {
    setSyncing(true);
    setNotice(null);
    try {
      const res = await fetch("/api/templates", { method: "PUT" });
      const json = (await res.json()) as {
        templates?: MessageTemplate[];
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setNotice({ type: "err", text: json.error || "Failed to sync templates." });
      } else {
        setTemplates(json.templates || []);
        if (json.templates?.[0]) setSelected(json.templates[0]);
        setNotice({
          type: "ok",
          text: json.message || "Templates synced successfully.",
        });
      }
    } finally {
      setSyncing(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setNotice(null);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          language,
          headerText: headerText || undefined,
          bodyText,
          footerText: footerText || undefined,
        }),
      });
      const json = (await res.json()) as {
        template?: MessageTemplate;
        error?: string;
      };
      if (!res.ok || !json.template) {
        setNotice({ type: "err", text: json.error || "Failed to create template." });
      } else {
        setTemplates((prev) => [json.template!, ...prev]);
        setSelected(json.template);
        setShowCreate(false);
        setName("");
        setNotice({
          type: "ok",
          text:
            workspace?.mode === "live"
              ? `Submitted "${json.template.name}" to Meta for approval.`
              : `Created approved demo template "${json.template.name}".`,
        });
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <AppShell
      title="Message Templates"
      subtitle="Official Meta WhatsApp Business templates required for outbound bulk messaging"
      action={
        <div className="flex items-center gap-2">
          <button
            onClick={() => void handleSync()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            Sync from Meta
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Template
          </button>
        </div>
      }
    >
      <div className="space-y-5">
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
            <span>{notice.text}</span>
          </div>
        )}

        {loading ? (
          <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ) : templates.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-900">
              No templates synced yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Click &ldquo;Sync from Meta&rdquo; to pull approved templates from your WABA, or create a new one.
            </p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              {templates.map((tpl) => {
                const isSelected = selected?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelected(tpl)}
                    className={`w-full text-left bg-white rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                      isSelected
                        ? "border-emerald-500 ring-2 ring-emerald-500/15 shadow-sm"
                        : "border-slate-200/90 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-sm font-bold text-slate-900 truncate">
                          {tpl.name}
                        </span>
                        <TemplateStatusBadge status={tpl.status} />
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 uppercase">
                        {tpl.category} • {tpl.language}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-2.5 line-clamp-2 leading-relaxed">
                      {tpl.bodyText}
                    </p>
                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-400">
                      <span>
                        {tpl.variables.length} variable
                        {tpl.variables.length === 1 ? "" : "s"}
                        {tpl.buttons.length > 0 && ` • ${tpl.buttons.length} button(s)`}
                      </span>
                      <span>Updated {formatDateTime(tpl.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-4 text-center">
                Template Phone Preview
              </p>
              {selected ? (
                <WhatsAppPreview
                  businessName={workspace?.verifiedName || workspace?.businessName}
                  headerText={selected.headerText}
                  bodyText={renderTemplateBody(
                    selected.bodyText,
                    getSampleVariables(selected)
                  )}
                  footerText={selected.footerText}
                  buttons={selected.buttons}
                />
              ) : (
                <p className="text-xs text-slate-500 text-center py-12">
                  Select a template to preview it.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create Template Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Create WhatsApp Message Template
              </h3>
              <button
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Template Name
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="summer_sale_2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TemplateCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="MARKETING">MARKETING</option>
                    <option value="UTILITY">UTILITY</option>
                    <option value="AUTHENTICATION">AUTHENTICATION</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Language
                  </label>
                  <input
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    placeholder="en_US"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Header (optional)
                </label>
                <input
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  placeholder="Limited Time Offer"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message Body (use {`{{1}}`}, {`{{2}}`} for variables)
                </label>
                <textarea
                  required
                  rows={4}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Footer (optional)
                </label>
                <input
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder="Reply STOP to unsubscribe"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {workspace?.mode === "live" ? "Submit to Meta" : "Create Template"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
