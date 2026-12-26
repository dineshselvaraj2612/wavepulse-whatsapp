import { NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie } from "@/lib/auth";
import { encryptToken } from "@/lib/crypto";
import { fetchMetaTemplates, verifyMetaCredentials } from "@/lib/meta";
import {
  createOrUpdateLiveWorkspace,
  toSafeWorkspace,
  withStore,
} from "@/lib/store";
import { generateShortCode, maskSecret } from "@/lib/utils";

const connectSchema = z.object({
  businessName: z.string().trim().min(2, "Business name is required").max(80),
  phoneNumberId: z
    .string()
    .trim()
    .regex(/^\d{5,30}$/, "Phone Number ID must contain digits only"),
  wabaId: z
    .string()
    .trim()
    .regex(/^\d{5,30}$/, "WhatsApp Business Account ID must contain digits only"),
  accessToken: z
    .string()
    .trim()
    .min(20, "Please enter a valid Meta System User Access Token"),
  webhookVerifyToken: z.string().trim().optional(),
  graphVersion: z
    .string()
    .trim()
    .regex(/^v\d+\.\d+$/, "Graph API version must look like v21.0")
    .optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = connectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials payload" },
        { status: 400 }
      );
    }

    const { businessName, phoneNumberId, wabaId, accessToken } = parsed.data;
    const graphVersion =
      parsed.data.graphVersion || process.env.DEFAULT_GRAPH_VERSION || "v21.0";
    const webhookVerifyToken =
      parsed.data.webhookVerifyToken && parsed.data.webhookVerifyToken.length >= 6
        ? parsed.data.webhookVerifyToken
        : `wp_verify_${generateShortCode()}${generateShortCode()}`;

    const verification = await verifyMetaCredentials({
      phoneNumberId,
      wabaId,
      accessToken,
      graphVersion,
    });

    if (!verification.ok) {
      return NextResponse.json(
        {
          error: verification.error.message,
          metaErrorCode: verification.error.code,
        },
        { status: 401 }
      );
    }

    const workspace = await createOrUpdateLiveWorkspace({
      businessName,
      mode: "live",
      phoneNumberId,
      wabaId,
      encryptedAccessToken: encryptToken(accessToken),
      accessTokenMasked: maskSecret(accessToken),
      webhookVerifyToken,
      graphVersion,
      displayPhoneNumber: verification.info.displayPhoneNumber,
      verifiedName: verification.info.verifiedName || businessName,
      qualityRating: verification.info.qualityRating,
      messagingLimitTier: verification.info.messagingLimitTier,
      lastVerifiedAt: new Date().toISOString(),
    });

    // Best-effort initial template sync from Meta WABA
    const tplResult = await fetchMetaTemplates({
      wabaId,
      accessToken,
      workspaceId: workspace.id,
      graphVersion,
    });
    if (tplResult.ok && tplResult.templates.length > 0) {
      await withStore((store) => {
        store.templates = store.templates.filter((t) => t.workspaceId !== workspace.id);
        store.templates.push(...tplResult.templates);
      });
    }

    await setSessionCookie(workspace.id);

    return NextResponse.json({
      workspace: toSafeWorkspace(workspace),
      syncedTemplates: tplResult.ok ? tplResult.templates.length : 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to connect Meta API" },
      { status: 500 }
    );
  }
}
