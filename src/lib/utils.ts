import crypto from "crypto";
import type { CampaignMessage, CampaignStats, MessageTemplate } from "./types";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

export function generateShortCode(): string {
  return crypto.randomBytes(5).toString("base64url").replace(/[^a-zA-Z0-9]/g, "").slice(0, 8);
}

/**
 * Normalizes a phone number to WhatsApp E.164 digits (no '+', spaces, or dashes).
 * Returns null if the number does not have between 8 and 15 digits.
 */
export function normalizePhone(raw: string): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^\d]/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }
  return digits;
}

export function formatPhoneDisplay(phone: string): string {
  const clean = phone.replace(/[^\d]/g, "");
  if (!clean) return phone;
  return `+${clean}`;
}

export function maskSecret(secret: string): string {
  if (!secret) return "";
  if (secret.length <= 10) return "••••••••";
  return `${secret.slice(0, 6)}••••••${secret.slice(-4)}`;
}

export function extractTemplateVariables(bodyText: string): number[] {
  const matches = bodyText.match(/\{\{(\d+)\}\}/g) || [];
  const nums = new Set<number>();
  for (const m of matches) {
    const n = Number(m.replace(/[{}]/g, ""));
    if (Number.isInteger(n) && n > 0) nums.add(n);
  }
  return Array.from(nums).sort((a, b) => a - b);
}

export function renderTemplateBody(bodyText: string, variables: string[]): string {
  return bodyText.replace(/\{\{(\d+)\}\}/g, (_, numStr: string) => {
    const idx = Number(numStr) - 1;
    const val = variables[idx];
    return val !== undefined && val !== "" ? val : `{{${numStr}}}`;
  });
}

export function isOptOutKeyword(text: string): boolean {
  const normalized = text.trim().toUpperCase();
  return [
    "STOP",
    "UNSUBSCRIBE",
    "OPT OUT",
    "OPTOUT",
    "CANCEL",
    "QUIT",
    "END",
    "STOP ALL",
  ].includes(normalized);
}

export function computeCampaignStats(messages: CampaignMessage[]): CampaignStats {
  const total = messages.length;
  let queued = 0;
  let sent = 0;
  let delivered = 0;
  let read = 0;
  let failed = 0;
  let replied = 0;
  let clicked = 0;
  let totalClicks = 0;

  for (const m of messages) {
    if (m.status === "queued") queued++;
    if (m.status === "failed") {
      failed++;
    } else if (m.status !== "queued") {
      // Sent counts every message accepted by Meta (sent, delivered, or read)
      sent++;
    }
    if (m.status === "delivered" || m.status === "read" || m.deliveredAt) {
      delivered++;
    }
    if (m.status === "read" || m.readAt) {
      read++;
    }
    if (m.repliedAt) replied++;
    if (m.clickedAt || m.clickCount > 0) {
      clicked++;
      totalClicks += Math.max(1, m.clickCount);
    }
  }

  const pct = (num: number, denom: number) =>
    denom > 0 ? Math.round((num / denom) * 1000) / 10 : 0;

  return {
    total,
    queued,
    sent,
    delivered,
    read,
    failed,
    replied,
    clicked,
    totalClicks,
    deliveryRate: pct(delivered, sent),
    readRate: pct(read, delivered || sent),
    replyRate: pct(replied, delivered || sent),
    clickRate: pct(clicked, delivered || sent),
    failureRate: pct(failed, total),
  };
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsv(text: string): Array<Record<string, string>> {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const rows: Array<Record<string, string>> = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] ?? "";
    });
    rows.push(row);
  }
  return rows;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function sanitizeTemplateName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}

export function getSampleVariables(template: MessageTemplate): string[] {
  return template.variables.map((v) => {
    switch (v) {
      case 1:
        return "Aarav Sharma";
      case 2:
        return "SAVE25";
      case 3:
        return "Dec 31";
      default:
        return `Value ${v}`;
    }
  });
}
