import type {
  MessageTemplate,
  TemplateButton,
  TemplateCategory,
  TemplateStatus,
} from "./types";
import { extractTemplateVariables, generateId } from "./utils";

const GRAPH_BASE = "https://graph.facebook.com";

export interface MetaPhoneInfo {
  id: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  qualityRating?: "GREEN" | "YELLOW" | "RED" | "UNKNOWN";
  messagingLimitTier?: string;
}

export interface MetaApiError {
  message: string;
  code?: number;
  type?: string;
}

function parseMetaError(json: unknown, fallback: string): MetaApiError {
  if (json && typeof json === "object" && "error" in json) {
    const err = (json as { error?: { message?: string; code?: number; type?: string } }).error;
    if (err?.message) {
      return {
        message: err.message,
        code: err.code,
        type: err.type,
      };
    }
  }
  return { message: fallback };
}

export async function verifyMetaCredentials(params: {
  phoneNumberId: string;
  wabaId: string;
  accessToken: string;
  graphVersion?: string;
}): Promise<{ ok: true; info: MetaPhoneInfo } | { ok: false; error: MetaApiError }> {
  const version = params.graphVersion || "v21.0";
  const url = `${GRAPH_BASE}/${version}/${encodeURIComponent(
    params.phoneNumberId
  )}?fields=id,display_phone_number,verified_name,quality_rating,messaging_limit_tier`;

  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
      },
      cache: "no-store",
    });

    const json = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      return {
        ok: false,
        error: parseMetaError(json, `Meta API returned HTTP ${res.status}`),
      };
    }

    const rawRating = String(json.quality_rating || "UNKNOWN").toUpperCase();
    const qualityRating: MetaPhoneInfo["qualityRating"] =
      rawRating === "GREEN" || rawRating === "YELLOW" || rawRating === "RED"
        ? rawRating
        : "UNKNOWN";

    return {
      ok: true,
      info: {
        id: String(json.id || params.phoneNumberId),
        displayPhoneNumber: json.display_phone_number
          ? String(json.display_phone_number)
          : undefined,
        verifiedName: json.verified_name ? String(json.verified_name) : undefined,
        qualityRating,
        messagingLimitTier: json.messaging_limit_tier
          ? String(json.messaging_limit_tier)
          : undefined,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: {
        message:
          err instanceof Error
            ? `Unable to reach Meta Graph API: ${err.message}`
            : "Unable to reach Meta Graph API",
      },
    };
  }
}

interface RawMetaTemplateComponent {
  type?: string;
  format?: string;
  text?: string;
  buttons?: Array<{
    type?: string;
    text?: string;
    url?: string;
    phone_number?: string;
  }>;
}

interface RawMetaTemplate {
  id?: string;
  name?: string;
  category?: string;
  language?: string;
  status?: string;
  components?: RawMetaTemplateComponent[];
}

export async function fetchMetaTemplates(params: {
  wabaId: string;
  accessToken: string;
  workspaceId: string;
  graphVersion?: string;
}): Promise<{ ok: true; templates: MessageTemplate[] } | { ok: false; error: MetaApiError }> {
  const version = params.graphVersion || "v21.0";
  const url = `${GRAPH_BASE}/${version}/${encodeURIComponent(
    params.wabaId
  )}/message_templates?limit=100`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${params.accessToken}` },
      cache: "no-store",
    });
    const json = (await res.json()) as { data?: RawMetaTemplate[] };
    if (!res.ok) {
      return { ok: false, error: parseMetaError(json, `Meta API HTTP ${res.status}`) };
    }

    const templates: MessageTemplate[] = (json.data || []).map((t) => {
      const comps = t.components || [];
      const header = comps.find((c) => c.type === "HEADER" && c.format === "TEXT");
      const body = comps.find((c) => c.type === "BODY");
      const footer = comps.find((c) => c.type === "FOOTER");
      const btnComp = comps.find((c) => c.type === "BUTTONS");
      const bodyText = body?.text || "";
      const buttons: TemplateButton[] = (btnComp?.buttons || []).map((b) => ({
        type:
          b.type === "URL"
            ? "URL"
            : b.type === "PHONE_NUMBER"
            ? "PHONE_NUMBER"
            : "QUICK_REPLY",
        text: b.text || "Button",
        url: b.url,
        phoneNumber: b.phone_number,
      }));

      const rawStatus = (t.status || "PENDING").toUpperCase();
      const status: TemplateStatus =
        rawStatus === "APPROVED" ||
        rawStatus === "PENDING" ||
        rawStatus === "REJECTED" ||
        rawStatus === "PAUSED"
          ? rawStatus
          : "PENDING";

      const rawCategory = (t.category || "MARKETING").toUpperCase();
      const category: TemplateCategory =
        rawCategory === "UTILITY" || rawCategory === "AUTHENTICATION"
          ? rawCategory
          : "MARKETING";

      return {
        id: generateId("tpl"),
        workspaceId: params.workspaceId,
        metaTemplateId: t.id,
        name: t.name || "unnamed_template",
        category,
        language: t.language || "en_US",
        status,
        headerText: header?.text,
        bodyText,
        footerText: footer?.text,
        buttons,
        variables: extractTemplateVariables(bodyText),
        updatedAt: new Date().toISOString(),
      };
    });

    return { ok: true, templates };
  } catch (err) {
    return {
      ok: false,
      error: {
        message: err instanceof Error ? err.message : "Failed to sync templates from Meta",
      },
    };
  }
}

export async function createMetaTemplate(params: {
  wabaId: string;
  accessToken: string;
  graphVersion?: string;
  name: string;
  category: TemplateCategory;
  language: string;
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttons?: TemplateButton[];
}): Promise<{ ok: true; metaTemplateId: string; status: TemplateStatus } | { ok: false; error: MetaApiError }> {
  const version = params.graphVersion || "v21.0";
  const url = `${GRAPH_BASE}/${version}/${encodeURIComponent(params.wabaId)}/message_templates`;

  const components: Array<Record<string, unknown>> = [];
  if (params.headerText?.trim()) {
    components.push({
      type: "HEADER",
      format: "TEXT",
      text: params.headerText.trim(),
    });
  }

  const vars = extractTemplateVariables(params.bodyText);
  const bodyComponent: Record<string, unknown> = {
    type: "BODY",
    text: params.bodyText.trim(),
  };
  if (vars.length > 0) {
    bodyComponent.example = {
      body_text: [vars.map((v) => `Sample ${v}`)],
    };
  }
  components.push(bodyComponent);

  if (params.footerText?.trim()) {
    components.push({
      type: "FOOTER",
      text: params.footerText.trim(),
    });
  }
  if (params.buttons && params.buttons.length > 0) {
    components.push({
      type: "BUTTONS",
      buttons: params.buttons.map((b) => {
        if (b.type === "URL") {
          return { type: "URL", text: b.text, url: b.url };
        }
        if (b.type === "PHONE_NUMBER") {
          return { type: "PHONE_NUMBER", text: b.text, phone_number: b.phoneNumber };
        }
        return { type: "QUICK_REPLY", text: b.text };
      }),
    });
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: params.name,
        category: params.category,
        language: params.language,
        components,
      }),
    });
    const json = (await res.json()) as { id?: string; status?: string };
    if (!res.ok) {
      return { ok: false, error: parseMetaError(json, `Meta API HTTP ${res.status}`) };
    }
    return {
      ok: true,
      metaTemplateId: json.id || "",
      status: (json.status?.toUpperCase() as TemplateStatus) || "PENDING",
    };
  } catch (err) {
    return {
      ok: false,
      error: { message: err instanceof Error ? err.message : "Failed to create template" },
    };
  }
}

export async function sendMetaTemplateMessage(params: {
  phoneNumberId: string;
  accessToken: string;
  graphVersion?: string;
  to: string;
  templateName: string;
  language: string;
  bodyVariables: string[];
}): Promise<{ ok: true; wamid: string } | { ok: false; error: MetaApiError }> {
  const version = params.graphVersion || "v21.0";
  const url = `${GRAPH_BASE}/${version}/${encodeURIComponent(params.phoneNumberId)}/messages`;

  const components: Array<Record<string, unknown>> = [];
  if (params.bodyVariables.length > 0) {
    components.push({
      type: "body",
      parameters: params.bodyVariables.map((text) => ({
        type: "text",
        text: String(text || "—"),
      })),
    });
  }

  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: params.to,
    type: "template",
    template: {
      name: params.templateName,
      language: { code: params.language },
      ...(components.length > 0 ? { components } : {}),
    },
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as {
      messages?: Array<{ id?: string }>;
    };
    if (!res.ok) {
      return { ok: false, error: parseMetaError(json, `Meta API HTTP ${res.status}`) };
    }
    const wamid = json.messages?.[0]?.id;
    if (!wamid) {
      return { ok: false, error: { message: "Meta API did not return a message ID (wamid)" } };
    }
    return { ok: true, wamid };
  } catch (err) {
    return {
      ok: false,
      error: { message: err instanceof Error ? err.message : "Network error sending message" },
    };
  }
}

export async function sendMetaTextReply(params: {
  phoneNumberId: string;
  accessToken: string;
  graphVersion?: string;
  to: string;
  text: string;
}): Promise<{ ok: true; wamid: string } | { ok: false; error: MetaApiError }> {
  const version = params.graphVersion || "v21.0";
  const url = `${GRAPH_BASE}/${version}/${encodeURIComponent(params.phoneNumberId)}/messages`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: params.to,
        type: "text",
        text: { preview_url: true, body: params.text },
      }),
    });
    const json = (await res.json()) as { messages?: Array<{ id?: string }> };
    if (!res.ok) {
      return { ok: false, error: parseMetaError(json, `Meta API HTTP ${res.status}`) };
    }
    const wamid = json.messages?.[0]?.id || "";
    return { ok: true, wamid };
  } catch (err) {
    return {
      ok: false,
      error: { message: err instanceof Error ? err.message : "Network error sending reply" },
    };
  }
}
