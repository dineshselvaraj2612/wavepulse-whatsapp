import { NextResponse } from "next/server";
import {
  applyMessageStatusUpdate,
  findWorkspaceByPhoneNumberId,
  findWorkspaceByVerifyToken,
  recordInboundReply,
  withStore,
} from "@/lib/store";
import type { MessageStatus } from "@/lib/types";
import { generateId } from "@/lib/utils";

/**
 * Official Meta WhatsApp Cloud API Webhook Verification (GET)
 * Meta calls: ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token") || "";
  const challenge = searchParams.get("hub.challenge") || "";

  if (mode === "subscribe" && token) {
    const ws = findWorkspaceByVerifyToken(token);
    if (ws) {
      await withStore((store) => {
        store.webhookLogs.unshift({
          id: generateId("wh"),
          workspaceId: ws.id,
          eventType: "verification",
          summary: "Meta Webhook endpoint verified successfully",
          status: "verified",
          payload: { mode, challenge_present: Boolean(challenge) },
          receivedAt: new Date().toISOString(),
        });
      });
      return new NextResponse(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }
  }

  return NextResponse.json(
    { error: "Webhook verification token mismatch" },
    { status: 403 }
  );
}

interface MetaWebhookBody {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        metadata?: {
          phone_number_id?: string;
          display_phone_number?: string;
        };
        contacts?: Array<{
          wa_id?: string;
          profile?: { name?: string };
        }>;
        statuses?: Array<{
          id?: string;
          status?: string;
          timestamp?: string;
          recipient_id?: string;
          errors?: Array<{
            code?: number;
            title?: string;
            message?: string;
          }>;
        }>;
        messages?: Array<{
          id?: string;
          from?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: {
            button_reply?: { title?: string };
            list_reply?: { title?: string };
          };
        }>;
      };
    }>;
  }>;
}

/**
 * Official Meta WhatsApp Cloud API Webhook Events (POST)
 * Handles:
 *  - statuses: sent, delivered, read, failed (with error codes & titles)
 *  - messages: inbound customer replies & automatic STOP opt-out detection
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as MetaWebhookBody;
    if (body.object !== "whatsapp_business_account") {
      return NextResponse.json({ received: true });
    }

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        const value = change.value;
        if (!value) continue;

        const phoneNumberId = value.metadata?.phone_number_id || "";
        const ws = findWorkspaceByPhoneNumberId(phoneNumberId);
        const contactNameMap = new Map<string, string>();
        for (const c of value.contacts || []) {
          if (c.wa_id && c.profile?.name) {
            contactNameMap.set(c.wa_id, c.profile.name);
          }
        }

        // Delivery & read receipts
        for (const st of value.statuses || []) {
          const rawStatus = (st.status || "").toLowerCase();
          if (
            rawStatus !== "sent" &&
            rawStatus !== "delivered" &&
            rawStatus !== "read" &&
            rawStatus !== "failed"
          ) {
            continue;
          }
          const ts = st.timestamp
            ? new Date(Number(st.timestamp) * 1000).toISOString()
            : new Date().toISOString();
          const firstErr = st.errors?.[0];

          await applyMessageStatusUpdate({
            workspaceId: ws?.id,
            wamid: st.id,
            status: rawStatus as MessageStatus,
            errorCode: firstErr?.code ? String(firstErr.code) : undefined,
            errorTitle: firstErr?.title || firstErr?.message,
            timestampIso: ts,
            rawPayload: st,
            eventType: rawStatus === "failed" ? "error" : "status",
          });
        }

        // Inbound customer messages / replies / opt-outs
        if (ws) {
          for (const msg of value.messages || []) {
            const fromPhone = msg.from || "";
            if (!fromPhone) continue;
            const text =
              msg.text?.body ||
              msg.button?.text ||
              msg.interactive?.button_reply?.title ||
              msg.interactive?.list_reply?.title ||
              `[${msg.type || "media"} message]`;
            const ts = msg.timestamp
              ? new Date(Number(msg.timestamp) * 1000).toISOString()
              : new Date().toISOString();

            await recordInboundReply({
              workspaceId: ws.id,
              fromPhone,
              contactName: contactNameMap.get(fromPhone),
              text,
              wamid: msg.id,
              timestampIso: ts,
              rawPayload: msg,
              eventType: "message",
            });
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid webhook payload" },
      { status: 400 }
    );
  }
}
