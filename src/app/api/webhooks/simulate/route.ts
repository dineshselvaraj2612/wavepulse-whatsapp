import { NextResponse } from "next/server";
import { getActiveWorkspace } from "@/lib/auth";
import {
  applyMessageStatusUpdate,
  getStoreSnapshot,
  recordInboundReply,
} from "@/lib/store";

export async function POST(request: Request) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as {
    type: "delivered" | "read" | "failed" | "reply" | "opt_out";
    messageId?: string;
    replyText?: string;
  };

  const store = getStoreSnapshot();
  const wsMessages = store.messages.filter((m) => m.workspaceId === ws.id);
  const target =
    (body.messageId && wsMessages.find((m) => m.id === body.messageId)) ||
    wsMessages.find((m) => m.status === "sent") ||
    wsMessages.find((m) => m.status === "delivered") ||
    wsMessages[0];

  if (!target) {
    return NextResponse.json(
      { error: "No campaign messages found yet. Launch a campaign first." },
      { status: 400 }
    );
  }

  if (body.type === "delivered" || body.type === "read" || body.type === "failed") {
    const updated = await applyMessageStatusUpdate({
      workspaceId: ws.id,
      campaignMessageId: target.id,
      status: body.type,
      errorCode: body.type === "failed" ? "131026" : undefined,
      errorTitle:
        body.type === "failed"
          ? "Simulated failure: Message undeliverable"
          : undefined,
      eventType: "simulation",
    });
    return NextResponse.json({ ok: true, message: updated });
  }

  if (body.type === "reply" || body.type === "opt_out") {
    const text =
      body.type === "opt_out"
        ? "STOP"
        : body.replyText?.trim() || "Yes, tell me more about this offer!";
    const entry = await recordInboundReply({
      workspaceId: ws.id,
      fromPhone: target.recipientPhone,
      contactName: target.recipientName,
      text,
      wamid: `wamid.SIM_${Date.now()}`,
      eventType: "simulation",
    });
    return NextResponse.json({ ok: true, reply: entry });
  }

  return NextResponse.json({ error: "Unsupported simulation type" }, { status: 400 });
}
