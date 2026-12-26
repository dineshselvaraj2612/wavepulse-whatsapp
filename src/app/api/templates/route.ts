import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveWorkspace, getDecryptedAccessToken } from "@/lib/auth";
import { createMetaTemplate, fetchMetaTemplates } from "@/lib/meta";
import { getWorkspaceTemplates, withStore } from "@/lib/store";
import type { MessageTemplate } from "@/lib/types";
import {
  extractTemplateVariables,
  generateId,
  sanitizeTemplateName,
} from "@/lib/utils";

const createSchema = z.object({
  name: z.string().trim().min(2).max(64),
  category: z.enum(["MARKETING", "UTILITY", "AUTHENTICATION"]),
  language: z.string().trim().min(2).default("en_US"),
  headerText: z.string().trim().max(60).optional(),
  bodyText: z.string().trim().min(5).max(1024),
  footerText: z.string().trim().max(60).optional(),
  buttons: z
    .array(
      z.object({
        type: z.enum(["QUICK_REPLY", "URL", "PHONE_NUMBER"]),
        text: z.string().trim().min(1).max(25),
        url: z.string().trim().optional(),
        phoneNumber: z.string().trim().optional(),
      })
    )
    .max(3)
    .optional(),
});

export async function GET() {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ templates: getWorkspaceTemplates(ws.id) });
}

export async function POST(request: Request) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid template fields" },
        { status: 400 }
      );
    }

    const sanitizedName = sanitizeTemplateName(parsed.data.name);
    if (!sanitizedName) {
      return NextResponse.json({ error: "Invalid template name" }, { status: 400 });
    }

    let metaTemplateId: string | undefined;
    let status: MessageTemplate["status"] = "APPROVED";

    if (ws.mode === "live") {
      const accessToken = getDecryptedAccessToken(ws);
      const res = await createMetaTemplate({
        wabaId: ws.wabaId,
        accessToken,
        graphVersion: ws.graphVersion,
        name: sanitizedName,
        category: parsed.data.category,
        language: parsed.data.language,
        headerText: parsed.data.headerText,
        bodyText: parsed.data.bodyText,
        footerText: parsed.data.footerText,
        buttons: parsed.data.buttons,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error.message }, { status: 400 });
      }
      metaTemplateId = res.metaTemplateId;
      status = res.status;
    }

    const template: MessageTemplate = {
      id: generateId("tpl"),
      workspaceId: ws.id,
      metaTemplateId,
      name: sanitizedName,
      category: parsed.data.category,
      language: parsed.data.language,
      status,
      headerText: parsed.data.headerText || undefined,
      bodyText: parsed.data.bodyText,
      footerText: parsed.data.footerText || undefined,
      buttons: parsed.data.buttons || [],
      variables: extractTemplateVariables(parsed.data.bodyText),
      updatedAt: new Date().toISOString(),
    };

    await withStore((store) => {
      store.templates.unshift(template);
    });

    return NextResponse.json({ template });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create template" },
      { status: 500 }
    );
  }
}

/** PUT: Sync templates directly from Meta WhatsApp Business Account */
export async function PUT() {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (ws.mode === "demo") {
    return NextResponse.json({
      templates: getWorkspaceTemplates(ws.id),
      syncedCount: getWorkspaceTemplates(ws.id).length,
      message: "Demo templates refreshed.",
    });
  }

  const accessToken = getDecryptedAccessToken(ws);
  const result = await fetchMetaTemplates({
    wabaId: ws.wabaId,
    accessToken,
    workspaceId: ws.id,
    graphVersion: ws.graphVersion,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error.message }, { status: 400 });
  }

  await withStore((store) => {
    store.templates = store.templates.filter((t) => t.workspaceId !== ws.id);
    store.templates.push(...result.templates);
  });

  return NextResponse.json({
    templates: getWorkspaceTemplates(ws.id),
    syncedCount: result.templates.length,
    message: `Synced ${result.templates.length} template(s) from Meta.`,
  });
}
