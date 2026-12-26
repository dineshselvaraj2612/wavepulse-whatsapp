import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveWorkspace, getDecryptedAccessToken } from "@/lib/auth";
import { sendMetaTextReply } from "@/lib/meta";
import { getStoreSnapshot, withStore } from "@/lib/store";
import { generateId, normalizePhone } from "@/lib/utils";

const replySchema = z.object({
  phone: z.string().trim().min(5),
  contactName: z.string().trim().optional(),
  text: z.string().trim().min(1).max(4096),
});

export async function GET() {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const store = getStoreSnapshot();
  const messages = store.inbox
    .filter((m) => m.workspaceId === ws.id)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const campaignsMap = new Map(
    store.campaigns
      .filter((c) => c.workspaceId === ws.id)
      .map((c) => [c.id, c.name])
  );

  const threadMap = new Map<
    string,
    {
      phone: string;
      contactName: string;
      lastMessage: string;
      lastTimestamp: string;
      unreadCount: number;
      optedOut: boolean;
      campaignName?: string;
      messages: typeof messages;
    }
  >();

  for (const m of messages) {
    const contact = store.contacts.find(
      (c) => c.workspaceId === ws.id && c.phone === m.contactPhone
    );
    const existing = threadMap.get(m.contactPhone);
    if (!existing) {
      threadMap.set(m.contactPhone, {
        phone: m.contactPhone,
        contactName: contact?.name || m.contactName,
        lastMessage: m.text,
        lastTimestamp: m.timestamp,
        unreadCount: m.direction === "inbound" && !m.readByAgent ? 1 : 0,
        optedOut: Boolean(contact?.optedOut || m.isOptOutKeyword),
        campaignName: m.campaignId ? campaignsMap.get(m.campaignId) : undefined,
        messages: [m],
      });
    } else {
      existing.lastMessage = m.text;
      existing.lastTimestamp = m.timestamp;
      if (m.direction === "inbound" && !m.readByAgent) existing.unreadCount++;
      if (contact?.optedOut || m.isOptOutKeyword) existing.optedOut = true;
      if (!existing.campaignName && m.campaignId) {
        existing.campaignName = campaignsMap.get(m.campaignId);
      }
      existing.messages.push(m);
    }
  }

  const threads = Array.from(threadMap.values()).sort(
    (a, b) => new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
  );

  return NextResponse.json({ threads });
}

export async function POST(request: Request) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid reply" },
      { status: 400 }
    );
  }

  const phone = normalizePhone(parsed.data.phone);
  if (!phone) {
    return NextResponse.json({ error: "Invalid phone number" }, { status: 400 });
  }

  let wamid = `wamid.DEMO_REPLY_${Date.now()}`;
  if (ws.mode === "live") {
    const accessToken = getDecryptedAccessToken(ws);
    const res = await sendMetaTextReply({
      phoneNumberId: ws.phoneNumberId,
      accessToken,
      graphVersion: ws.graphVersion,
      to: phone,
      text: parsed.data.text,
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error.message }, { status: 400 });
    }
    wamid = res.wamid;
  }

  const message = await withStore((store) => {
    const entry = {
      id: generateId("out"),
      workspaceId: ws.id,
      contactPhone: phone,
      contactName: parsed.data.contactName || `+${phone}`,
      direction: "outbound" as const,
      text: parsed.data.text,
      wamid,
      timestamp: new Date().toISOString(),
      readByAgent: true,
    };
    store.inbox.push(entry);
    // Mark inbound messages in this thread as read
    for (const m of store.inbox) {
      if (m.workspaceId === ws.id && m.contactPhone === phone && m.direction === "inbound") {
        m.readByAgent = true;
      }
    }
    return entry;
  });

  return NextResponse.json({ message });
}

export async function PATCH(request: Request) {
  const ws = await getActiveWorkspace();
  if (!ws) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as { phone?: string };
  if (!body.phone) {
    return NextResponse.json({ error: "phone is required" }, { status: 400 });
  }

  await withStore((store) => {
    for (const m of store.inbox) {
      if (m.workspaceId === ws.id && m.contactPhone === body.phone && m.direction === "inbound") {
        m.readByAgent = true;
      }
    }
  });
  return NextResponse.json({ ok: true });
}
