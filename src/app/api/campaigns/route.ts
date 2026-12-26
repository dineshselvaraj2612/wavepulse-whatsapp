import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveWorkspace } from "@/lib/auth";
import { dispatchCampaign } from "@/lib/dispatcher";
import { getWorkspaceCampaigns, withStore } from "@/lib/store";
import type { Campaign, CampaignMessage, VariableMapping } from "@/lib/types";
import {
  generateId,
  generateShortCode,
  normalizePhone,
  renderTemplateBody,
} from "@/lib/utils";

const recipientSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().optional(),
  phone: z.string().trim().min(5),
  email: z.string().trim().optional(),
  attributes: z.record(z.string()).optional(),
});

const createCampaignSchema = z.object({
  name: z.string().trim().min(2, "Campaign name is required").max(120),
  templateId: z.string().trim().min(1, "Select an approved template"),
  variableMappings: z
    .array(
      z.object({
        index: z.number().int().positive(),
        type: z.enum(["static", "name", "phone", "email", "attribute"]),
        value: z.string(),
      })
    )
    .default([]),
  trackedTargetUrl: z.string().trim().optional(),
  batchDelayMs: z.number().int().min(0).max(5000).default(150),
  skipOptedOut: z.boolean().default(true),
  sendMode: z.enum(["now", "draft", "schedule"]).default("now"),
  scheduledAt: z.string().optional(),
  /** Select all contacts, by tag, or explicit list of recipients */
  audienceMode: z.enum(["all", "tag", "custom"]).default("all"),
  audienceTag: z.string().optional(),
  customRecipients: z.array(recipientSchema).optional(),
});

function resolveVariables(
  mappings: VariableMapping[],
  recipient: { name: string; phone: string; email?: string; attributes: Record<string, string> },
  trackedUrl?: string
): string[] {
  if (mappings.length === 0) return [];
  const sorted = [...mappings].sort((a, b) => a.index - b.index);
  return sorted.map((m) => {
    let val = "";
    if (m.type === "name") val = recipient.name.split(" ")[0] || recipient.name;
    else if (m.type === "phone") val = `+${recipient.phone}`;
    else if (m.type === "email") val = recipient.email || "";
    else if (m.type === "attribute") val = recipient.attributes[m.value] || "";
    else val = m.value;

    if (trackedUrl && val.includes("{{TRACK_URL}}")) {
      val = val.replaceAll("{{TRACK_URL}}", trackedUrl);
    }
    return val || "—";
  });
}

export async function GET() {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ campaigns: getWorkspaceCampaigns(ws.id) });
}

export async function POST(request: Request) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid campaign payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(request.url).origin ||
      "http://localhost:3000";

    const created = await withStore((store) => {
      const template = store.templates.find(
        (t) => t.id === data.templateId && t.workspaceId === ws.id
      );
      if (!template) {
        throw new Error("Selected template not found");
      }

      // Build deduplicated recipient pool
      const seenPhones = new Set<string>();
      const optedOutPhones = new Set(
        store.contacts
          .filter((c) => c.workspaceId === ws.id && c.optedOut)
          .map((c) => c.phone)
      );

      const pool: Array<{
        contactId?: string;
        name: string;
        phone: string;
        email?: string;
        attributes: Record<string, string>;
      }> = [];

      if (data.audienceMode === "custom" && data.customRecipients) {
        for (const r of data.customRecipients) {
          const phone = normalizePhone(r.phone);
          if (!phone || seenPhones.has(phone)) continue;
          if (data.skipOptedOut && optedOutPhones.has(phone)) continue;
          seenPhones.add(phone);
          pool.push({
            contactId: r.id,
            name: r.name?.trim() || `+${phone}`,
            phone,
            email: r.email,
            attributes: r.attributes || {},
          });
        }
      } else {
        const contacts = store.contacts.filter((c) => {
          if (c.workspaceId !== ws.id) return false;
          if (data.skipOptedOut && c.optedOut) return false;
          if (data.audienceMode === "tag" && data.audienceTag) {
            return c.tags.includes(data.audienceTag);
          }
          return true;
        });
        for (const c of contacts) {
          if (seenPhones.has(c.phone)) continue;
          seenPhones.add(c.phone);
          pool.push({
            contactId: c.id,
            name: c.name,
            phone: c.phone,
            email: c.email,
            attributes: c.attributes || {},
          });
        }
      }

      if (pool.length === 0) {
        throw new Error(
          "No eligible recipients found. Check your audience selection or opt-out list."
        );
      }

      const now = new Date().toISOString();
      const campaignId = generateId("cmp");
      const campaign: Campaign = {
        id: campaignId,
        workspaceId: ws.id,
        name: data.name,
        templateId: template.id,
        templateName: template.name,
        templateLanguage: template.language,
        templateBody: template.bodyText,
        variableMappings: data.variableMappings,
        trackedTargetUrl: data.trackedTargetUrl?.trim() || undefined,
        batchDelayMs: data.batchDelayMs,
        skipOptedOut: data.skipOptedOut,
        status:
          data.sendMode === "schedule"
            ? "scheduled"
            : data.sendMode === "draft"
            ? "draft"
            : "sending",
        totalRecipients: pool.length,
        scheduledAt: data.sendMode === "schedule" ? data.scheduledAt : undefined,
        createdAt: now,
      };

      const messages: CampaignMessage[] = pool.map((r) => {
        const trackingCode = generateShortCode();
        const trackedUrl = campaign.trackedTargetUrl
          ? `${baseUrl}/r/${trackingCode}`
          : undefined;
        const resolvedVariables = resolveVariables(
          data.variableMappings,
          r,
          trackedUrl
        );
        return {
          id: generateId("msg"),
          workspaceId: ws.id,
          campaignId,
          contactId: r.contactId,
          recipientName: r.name,
          recipientPhone: r.phone,
          resolvedVariables,
          renderedBody: renderTemplateBody(template.bodyText, resolvedVariables),
          status: "queued",
          trackingCode,
          clickCount: 0,
          queuedAt: now,
          updatedAt: now,
        };
      });

      store.campaigns.unshift(campaign);
      store.messages.push(...messages);
      return campaign;
    });

    // Fire campaign dispatch asynchronously for snappy UI response
    if (data.sendMode === "now") {
      void dispatchCampaign(ws.id, created.id, false).catch(() => {});
    }

    return NextResponse.json({ campaign: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create campaign" },
      { status: 400 }
    );
  }
}
