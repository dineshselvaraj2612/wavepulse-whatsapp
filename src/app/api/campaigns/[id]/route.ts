import { NextResponse } from "next/server";
import { getActiveWorkspace } from "@/lib/auth";
import { dispatchCampaign } from "@/lib/dispatcher";
import { getCampaignDetail, withStore } from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const detail = getCampaignDetail(ws.id, id);
  if (!detail) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }
  return NextResponse.json(detail);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = (await request.json()) as {
    action: "pause" | "send" | "retry_failed";
  };

  if (body.action === "pause") {
    await withStore((store) => {
      const cmp = store.campaigns.find((c) => c.id === id && c.workspaceId === ws.id);
      if (cmp) cmp.status = "paused";
    });
    return NextResponse.json(getCampaignDetail(ws.id, id));
  }

  if (body.action === "send") {
    void dispatchCampaign(ws.id, id, false).catch(() => {});
    return NextResponse.json({ ok: true, status: "sending" });
  }

  if (body.action === "retry_failed") {
    void dispatchCampaign(ws.id, id, true).catch(() => {});
    return NextResponse.json({ ok: true, status: "sending" });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  await withStore((store) => {
    store.campaigns = store.campaigns.filter((c) => !(c.id === id && c.workspaceId === ws.id));
    store.messages = store.messages.filter(
      (m) => !(m.campaignId === id && m.workspaceId === ws.id)
    );
  });

  return NextResponse.json({ ok: true });
}
