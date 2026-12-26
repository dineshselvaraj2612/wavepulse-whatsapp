"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Upload,
  UserPlus,
  Trash2,
  ShieldBan,
  ShieldCheck,
  X,
  CheckCircle2,
  Download,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import type { Contact } from "@/lib/types";
import { escapeCsvCell, formatDateTime, normalizePhone, parseCsv } from "@/lib/utils";

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "opted_out">("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [notice, setNotice] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newTags, setNewTags] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/contacts", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { contacts: Contact[] };
      setContacts(json.contacts || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const tags = useMemo(() => {
    const s = new Set<string>();
    for (const c of contacts) for (const t of c.tags) s.add(t);
    return Array.from(s).sort();
  }, [contacts]);

  const filtered = useMemo(() => {
    return contacts.filter((c) => {
      if (filter === "active" && c.optedOut) return false;
      if (filter === "opted_out" && !c.optedOut) return false;
      if (tagFilter !== "all" && !c.tags.includes(tagFilter)) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          (c.email || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [contacts, filter, tagFilter, query]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        phone: newPhone,
        email: newEmail || undefined,
        tags: newTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      }),
    });
    const json = (await res.json()) as {
      contacts?: Contact[];
      added?: number;
      updated?: number;
      error?: string;
    };
    if (res.ok && json.contacts) {
      setContacts(json.contacts);
      setShowAdd(false);
      setNewName("");
      setNewPhone("");
      setNewEmail("");
      setNewTags("");
      setNotice("Contact saved successfully.");
    } else {
      setNotice(json.error || "Invalid phone number.");
    }
  }

  async function handleCsvImport(file: File | null) {
    if (!file) return;
    const text = await file.text();
    const rows = parseCsv(text);
    const payload = rows
      .map((r) => {
        const phone = normalizePhone(
          r.phone || r.mobile || r.whatsapp || r.number || r["phone number"] || ""
        );
        if (!phone) return null;
        const attrs: Record<string, string> = {};
        for (const [k, v] of Object.entries(r)) {
          if (!["name", "phone", "mobile", "whatsapp", "email", "tags"].includes(k)) {
            attrs[k] = v;
          }
        }
        return {
          name: r.name || r["full name"] || `+${phone}`,
          phone,
          email: r.email || undefined,
          tags: (r.tags || "")
            .split(/[,;]/)
            .map((t) => t.trim())
            .filter(Boolean),
          attributes: attrs,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (payload.length === 0) {
      setNotice("No valid phone numbers found in CSV. Include a 'phone' column.");
      return;
    }

    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contacts: payload }),
    });
    const json = (await res.json()) as {
      contacts?: Contact[];
      added?: number;
      updated?: number;
    };
    if (res.ok && json.contacts) {
      setContacts(json.contacts);
      setNotice(
        `CSV imported: ${json.added || 0} added, ${json.updated || 0} updated.`
      );
    }
  }

  async function toggleOptOut(c: Contact) {
    const res = await fetch("/api/contacts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, optedOut: !c.optedOut }),
    });
    if (res.ok) {
      setContacts((prev) =>
        prev.map((item) =>
          item.id === c.id ? { ...item, optedOut: !c.optedOut } : item
        )
      );
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/contacts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setContacts((prev) => prev.filter((c) => c.id !== id));
  }

  function exportCsv() {
    const headers = ["Name", "Phone", "Email", "Tags", "Opted Out", "Created At"];
    const lines = filtered.map((c) =>
      [
        c.name,
        `+${c.phone}`,
        c.email || "",
        c.tags.join("; "),
        c.optedOut ? "YES" : "NO",
        c.createdAt,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    const blob = new Blob([[headers.join(","), ...lines].join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "whatsapp_contacts.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell
      title="Contacts & Opt-Out Compliance"
      subtitle="Import CSV audiences, organize tags, and automatically suppress STOP opt-outs"
      action={
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleCsvImport(e.target.files?.[0] || null)}
            />
          </label>
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add Contact
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> {notice}
            </span>
            <button onClick={() => setNotice("")}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone, email..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filter}
              onChange={(e) =>
                setFilter(e.target.value as "all" | "active" | "opted_out")
              }
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
            >
              <option value="all">All ({contacts.length})</option>
              <option value="active">
                Subscribed ({contacts.filter((c) => !c.optedOut).length})
              </option>
              <option value="opted_out">
                Opted Out ({contacts.filter((c) => c.optedOut).length})
              </option>
            </select>
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
            >
              <option value="all">All Tags</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-4 py-3">Phone (E.164)</th>
                  <th className="px-4 py-3">Tags</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Added</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                      Loading contacts...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                      No contacts match your filter. Add or import a CSV to get started.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">{c.name}</p>
                        {c.email && (
                          <p className="text-[11px] text-slate-400">{c.email}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        +{c.phone}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {c.tags.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            c.tags.map((t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10.5px] font-medium"
                              >
                                {t}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {c.optedOut ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-[11px]">
                            <ShieldBan className="w-3 h-3" /> Opted Out
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                            <ShieldCheck className="w-3 h-3" /> Subscribed
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateTime(c.createdAt)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => void toggleOptOut(c)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-100 mr-1.5 cursor-pointer"
                        >
                          {c.optedOut ? "Re-subscribe" : "Opt Out"}
                        </button>
                        <button
                          onClick={() => void handleDelete(c.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete contact"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Add Contact</h3>
              <button
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Priya Nair"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  WhatsApp Phone (with country code)
                </label>
                <input
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+91 98765 01002"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email (optional)
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="priya@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="VIP, Repeat Buyer"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
