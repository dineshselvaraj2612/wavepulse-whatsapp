"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Send,
  Upload,
  Users,
  Link2,
  ShieldCheck,
  Loader2,
  AlertCircle,
  FileText,
  Clock,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { WhatsAppPreview } from "@/components/WhatsAppPreview";
import type {
  Contact,
  MessageTemplate,
  SafeWorkspace,
  VariableMapping,
  VariableMappingType,
} from "@/lib/types";
import { normalizePhone, parseCsv, renderTemplateBody } from "@/lib/utils";

interface ParsedCustomRecipient {
  name: string;
  phone: string;
  email?: string;
  attributes: Record<string, string>;
}

export default function NewCampaignPage() {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<SafeWorkspace | null>(null);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [variableMappings, setVariableMappings] = useState<VariableMapping[]>([]);
  const [audienceMode, setAudienceMode] = useState<"all" | "tag" | "custom">("all");
  const [audienceTag, setAudienceTag] = useState("");
  const [pasteInput, setPasteInput] = useState("");
  const [customRecipients, setCustomRecipients] = useState<ParsedCustomRecipient[]>([]);
  const [csvFileName, setCsvFileName] = useState("");
  const [trackedTargetUrl, setTrackedTargetUrl] = useState("");
  const [batchDelayMs, setBatchDelayMs] = useState(150);
  const [skipOptedOut, setSkipOptedOut] = useState(true);
  const [sendMode, setSendMode] = useState<"now" | "draft" | "schedule">("now");
  const [scheduledAt, setScheduledAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/templates").then((r) => r.json()),
      fetch("/api/contacts").then((r) => r.json()),
    ])
      .then(([meRes, tplRes, cntRes]) => {
        setWorkspace((meRes as { workspace: SafeWorkspace }).workspace || null);
        const tpls = ((tplRes as { templates: MessageTemplate[] }).templates || []).filter(
          (t) => t.status === "APPROVED"
        );
        setTemplates(tpls);
        if (tpls[0]) {
          setTemplateId(tpls[0].id);
          setVariableMappings(
            tpls[0].variables.map((idx) => ({
              index: idx,
              type: idx === 1 ? "name" : "static",
              value: idx === 1 ? "" : idx === 2 ? "SAVE20" : "Sunday",
            }))
          );
        }
        setContacts((cntRes as { contacts: Contact[] }).contacts || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) || null,
    [templates, templateId]
  );

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of contacts) for (const t of c.tags) set.add(t);
    return Array.from(set).sort();
  }, [contacts]);

  function handleTemplateChange(newId: string) {
    setTemplateId(newId);
    const tpl = templates.find((t) => t.id === newId);
    if (!tpl) {
      setVariableMappings([]);
      return;
    }
    setVariableMappings(
      tpl.variables.map((idx) => ({
        index: idx,
        type: idx === 1 ? "name" : "static",
        value: idx === 1 ? "" : "",
      }))
    );
  }

  function updateMapping(index: number, patch: Partial<VariableMapping>) {
    setVariableMappings((prev) =>
      prev.map((m) => (m.index === index ? { ...m, ...patch } : m))
    );
  }

  function handleCsvUpload(file: File | null) {
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const rows = parseCsv(text);
      const parsed: ParsedCustomRecipient[] = [];
      for (const r of rows) {
        const phoneRaw =
          r.phone || r.mobile || r.whatsapp || r.number || r["phone number"] || "";
        const phone = normalizePhone(phoneRaw);
        if (!phone) continue;
        const attrs: Record<string, string> = {};
        for (const [k, v] of Object.entries(r)) {
          if (!["phone", "mobile", "whatsapp", "number", "name", "email"].includes(k)) {
            attrs[k] = v;
          }
        }
        parsed.push({
          name: r.name || r["full name"] || r.first_name || `+${phone}`,
          phone,
          email: r.email || undefined,
          attributes: attrs,
        });
      }
      setCustomRecipients(parsed);
      setAudienceMode("custom");
    };
    reader.readAsText(file);
  }

  const parsedPastedRecipients = useMemo<ParsedCustomRecipient[]>(() => {
    if (!pasteInput.trim()) return [];
    const lines = pasteInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const out: ParsedCustomRecipient[] = [];
    for (const line of lines) {
      const parts = line.split(/[,\t;]/).map((p) => p.trim());
      if (parts.length >= 2) {
        const maybePhone = normalizePhone(parts[0]) ? parts[0] : parts[1];
        const maybeName = normalizePhone(parts[0]) ? parts[1] : parts[0];
        const phone = normalizePhone(maybePhone);
        if (phone) out.push({ name: maybeName || `+${phone}`, phone, attributes: {} });
      } else {
        const phone = normalizePhone(parts[0]);
        if (phone) out.push({ name: `+${phone}`, phone, attributes: {} });
      }
    }
    return out;
  }, [pasteInput]);

  const activeCustomList =
    customRecipients.length > 0 ? customRecipients : parsedPastedRecipients;

  const estimatedRecipients = useMemo(() => {
    if (audienceMode === "custom") return activeCustomList.length;
    return contacts.filter((c) => {
      if (skipOptedOut && c.optedOut) return false;
      if (audienceMode === "tag" && audienceTag) return c.tags.includes(audienceTag);
      return true;
    }).length;
  }, [audienceMode, audienceTag, contacts, skipOptedOut, activeCustomList]);

  const previewBody = useMemo(() => {
    if (!selectedTemplate) return "";
    const sample = variableMappings
      .sort((a, b) => a.index - b.index)
      .map((m) => {
        if (m.type === "name") return "Aarav";
        if (m.type === "phone") return "+919876501001";
        if (m.type === "email") return "aarav@example.com";
        if (m.type === "attribute") return m.value ? `[${m.value}]` : "VALUE";
        if (m.value.includes("{{TRACK_URL}}")) {
          return m.value.replaceAll("{{TRACK_URL}}", "https://track.link/r/a8x2");
        }
        return m.value || `{{${m.index}}}`;
      });
    return renderTemplateBody(selectedTemplate.bodyText, sample);
  }, [selectedTemplate, variableMappings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!selectedTemplate) {
      setError("Please select an approved WhatsApp message template.");
      return;
    }
    if (estimatedRecipients === 0) {
      setError("No eligible recipients selected. Import contacts or paste numbers.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          templateId: selectedTemplate.id,
          variableMappings,
          trackedTargetUrl: trackedTargetUrl || undefined,
          batchDelayMs,
          skipOptedOut,
          sendMode,
          scheduledAt: sendMode === "schedule" ? scheduledAt : undefined,
          audienceMode,
          audienceTag: audienceMode === "tag" ? audienceTag : undefined,
          customRecipients: audienceMode === "custom" ? activeCustomList : undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        campaign?: { id: string };
      };
      if (!res.ok || !json.campaign) {
        setError(json.error || "Failed to launch campaign.");
        setSubmitting(false);
        return;
      }
      router.push(`/campaigns/${json.campaign.id}`);
    } catch {
      setError("Network error while creating campaign.");
      setSubmitting(false);
    }
  }

  return (
    <AppShell
      title="New Bulk Campaign"
      subtitle="Build, preview, personalize, and dispatch an official WhatsApp Cloud API broadcast"
    >
      {loading ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Builder */}
          <div className="lg:col-span-8 space-y-5">
            {error && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex gap-2.5 items-start">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Step 1: Details & Template */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h2 className="text-sm font-bold text-slate-900">
                  Campaign Details &amp; Approved Meta Template
                </h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Campaign Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Holiday Offer Blast — VIP Customers"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Approved Message Template
                </label>
                {templates.length === 0 ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                    <FileText className="w-4 h-4 shrink-0" />
                    No APPROVED templates found yet. Sync or create one in the Templates tab first.
                  </div>
                ) : (
                  <select
                    value={templateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.category} • {t.language})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Variable Mapping */}
              {variableMappings.length > 0 && (
                <div className="pt-2 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">
                    Map Template Variables (personalize each message)
                  </p>
                  {variableMappings.map((m) => (
                    <div
                      key={m.index}
                      className="grid sm:grid-cols-12 gap-2.5 items-center bg-slate-50 p-3 rounded-xl border border-slate-200/70"
                    >
                      <span className="sm:col-span-2 text-xs font-mono font-bold text-emerald-700">
                        {`{{${m.index}}}`}
                      </span>
                      <select
                        value={m.type}
                        onChange={(e) =>
                          updateMapping(m.index, {
                            type: e.target.value as VariableMappingType,
                            value: "",
                          })
                        }
                        className="sm:col-span-4 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                      >
                        <option value="name">Recipient First Name</option>
                        <option value="static">Static Text</option>
                        <option value="phone">Phone Number</option>
                        <option value="email">Email Address</option>
                        <option value="attribute">Custom CSV/Contact Field</option>
                      </select>
                      <div className="sm:col-span-6">
                        {m.type === "static" || m.type === "attribute" ? (
                          <input
                            type="text"
                            value={m.value}
                            onChange={(e) =>
                              updateMapping(m.index, { value: e.target.value })
                            }
                            placeholder={
                              m.type === "attribute"
                                ? "Field key (e.g., coupon, city)"
                                : "Value (or insert {{TRACK_URL}})"
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                          />
                        ) : (
                          <p className="text-xs text-slate-500 px-2">
                            Automatically filled from each recipient&apos;s record
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Audience */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <h2 className="text-sm font-bold text-slate-900">
                    Select Recipients
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  {estimatedRecipients} eligible
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-2.5">
                {[
                  { id: "all", label: "All Saved Contacts" },
                  { id: "tag", label: "Filter by Tag" },
                  { id: "custom", label: "Upload CSV / Paste" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAudienceMode(opt.id as "all" | "tag" | "custom")}
                    className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      audienceMode === opt.id
                        ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {audienceMode === "tag" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Select Audience Tag
                  </label>
                  <select
                    value={audienceTag}
                    onChange={(e) => setAudienceTag(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Choose a tag...</option>
                    {availableTags.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {audienceMode === "custom" && (
                <div className="space-y-3">
                  <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 hover:border-emerald-400 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-emerald-600 mb-1.5" />
                    <span className="text-xs font-semibold text-slate-700">
                      {csvFileName
                        ? `Loaded: ${csvFileName} (${customRecipients.length} valid numbers)`
                        : "Upload CSV file (columns: name, phone, email, coupon...)"}
                    </span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={(e) => handleCsvUpload(e.target.files?.[0] || null)}
                    />
                  </label>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Or paste numbers directly (one per line: phone or phone,name)
                    </label>
                    <textarea
                      rows={4}
                      value={pasteInput}
                      onChange={(e) => {
                        setCustomRecipients([]);
                        setCsvFileName("");
                        setPasteInput(e.target.value);
                      }}
                      placeholder={`919876501001, Aarav Sharma\n14155550123, Maya Lin`}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Tracking & Safeguards */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <h2 className="text-sm font-bold text-slate-900">
                  Link Click Tracking &amp; Delivery Guardrails
                </h2>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                  <Link2 className="w-3.5 h-3.5 text-violet-600" />
                  Tracked Destination URL (optional — tracks per-recipient clicks)
                </label>
                <input
                  type="url"
                  value={trackedTargetUrl}
                  onChange={(e) => setTrackedTargetUrl(e.target.value)}
                  placeholder="https://yourstore.com/flash-sale"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Use <code className="bg-slate-100 px-1 rounded">{`{{TRACK_URL}}`}</code>{" "}
                  inside any static variable to inject each recipient&apos;s unique tracked link.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Rate-Limit Delay Between Sends (ms)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    step={50}
                    value={batchDelayMs}
                    onChange={(e) => setBatchDelayMs(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Dispatch Timing
                  </label>
                  <select
                    value={sendMode}
                    onChange={(e) =>
                      setSendMode(e.target.value as "now" | "draft" | "schedule")
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="now">Send Immediately</option>
                    <option value="draft">Save as Draft</option>
                    <option value="schedule">Schedule for Later</option>
                  </select>
                </div>
              </div>

              {sendMode === "schedule" && (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    Schedule Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipOptedOut}
                  onChange={(e) => setSkipOptedOut(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="text-xs font-medium text-emerald-900">
                  Automatically skip contacts who opted out (replied STOP) &amp; deduplicate numbers
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || !selectedTemplate}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Preparing &amp; Launching Campaign...
                  </>
                ) : sendMode === "now" ? (
                  <>
                    <Send className="w-4 h-4" />
                    Launch Bulk Campaign to {estimatedRecipients} Recipients
                  </>
                ) : sendMode === "schedule" ? (
                  "Save Scheduled Campaign"
                ) : (
                  "Save Campaign Draft"
                )}
              </button>
            </div>
          </div>

          {/* Right Live WhatsApp Phone Preview */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-4 text-center">
                Live WhatsApp Preview
              </p>
              <WhatsAppPreview
                businessName={workspace?.verifiedName || workspace?.businessName}
                headerText={selectedTemplate?.headerText}
                bodyText={previewBody}
                footerText={selectedTemplate?.footerText}
                buttons={selectedTemplate?.buttons}
              />
            </div>
          </div>
        </form>
      )}
    </AppShell>
  );
}
