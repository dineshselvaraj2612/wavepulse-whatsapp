import fs from "fs";
import path from "path";
import { createDemoSeedData } from "./demo-seed";
import type {
  Campaign,
  CampaignMessage,
  Contact,
  DashboardSummary,
  InboxMessage,
  MessageStatus,
  MessageTemplate,
  SafeWorkspace,
  StoreData,
  WebhookLog,
  Workspace,
} from "./types";
import {
  computeCampaignStats,
  generateId,
  isOptOutKeyword,
  normalizePhone,
} from "./utils";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

function emptyStore(): StoreData {
  return {
    workspaces: [],
    contacts: [],
    templates: [],
    campaigns: [],
    messages: [],
    inbox: [],
    webhookLogs: [],
  };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return emptyStore();
    }
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      workspaces: parsed.workspaces || [],
      contacts: parsed.contacts || [],
      templates: parsed.templates || [],
      campaigns: parsed.campaigns || [],
      messages: parsed.messages || [],
      inbox: parsed.inbox || [],
      webhookLogs: parsed.webhookLogs || [],
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, STORE_PATH);
}

let writeQueue: Promise<unknown> = Promise.resolve();

export function withStore<T>(mutator: (store: StoreData) => T | Promise<T>): Promise<T> {
  const run = writeQueue.then(async () => {
    const store = readStore();
    const result = await mutator(store);
    writeStore(store);
    return result;
  });
  writeQueue = run.catch(() => {});
  return run;
}

export function getStoreSnapshot(): StoreData {
  return readStore();
}

export function toSafeWorkspace(w: Workspace): SafeWorkspace {
  const { encryptedAccessToken: _omit, ...safe } = w;
  void _omit;
  return safe;
}

export function getWorkspaceById(workspaceId: string): Workspace | null {
  const store = readStore();
  return store.workspaces.find((w) => w.id === workspaceId) || null;
}

export function findWorkspaceByVerifyToken(token: string): Workspace | null {
  if (!token) return null;
  const store = readStore();
  return store.workspaces.find((w) => w.webhookVerifyToken === token) || null;
}

export function findWorkspaceByPhoneNumberId(phoneNumberId: string): Workspace | null {
  if (!phoneNumberId) return null;
  const store = readStore();
  return store.workspaces.find((w) => w.phoneNumberId === phoneNumberId) || null;
}

export async function createOrUpdateLiveWorkspace(
  input: Omit<Workspace, "id" | "createdAt"> & { existingId?: string }
): Promise<Workspace> {
  return withStore((store) => {
    const existing = store.workspaces.find(
      (w) =>
        (input.existingId && w.id === input.existingId) ||
        (w.mode === "live" &&
          w.phoneNumberId === input.phoneNumberId &&
          w.wabaId === input.wabaId)
    );
    if (existing) {
      existing.businessName = input.businessName;
      existing.encryptedAccessToken = input.encryptedAccessToken;
      existing.accessTokenMasked = input.accessTokenMasked;
      existing.webhookVerifyToken = input.webhookVerifyToken;
      existing.graphVersion = input.graphVersion;
      existing.displayPhoneNumber = input.displayPhoneNumber;
      existing.verifiedName = input.verifiedName;
      existing.qualityRating = input.qualityRating;
      existing.messagingLimitTier = input.messagingLimitTier;
      existing.lastVerifiedAt = input.lastVerifiedAt;
      return existing;
    }

    const ws: Workspace = {
      id: generateId("ws"),
      createdAt: new Date().toISOString(),
      businessName: input.businessName,
      mode: "live",
      phoneNumberId: input.phoneNumberId,
      wabaId: input.wabaId,
      encryptedAccessToken: input.encryptedAccessToken,
      accessTokenMasked: input.accessTokenMasked,
      webhookVerifyToken: input.webhookVerifyToken,
      graphVersion: input.graphVersion,
      displayPhoneNumber: input.displayPhoneNumber,
      verifiedName: input.verifiedName,
      qualityRating: input.qualityRating,
      messagingLimitTier: input.messagingLimitTier,
      lastVerifiedAt: input.lastVerifiedAt,
    };
    store.workspaces.push(ws);
    return ws;
  });
}

export async function createOrResetDemoWorkspace(existingId?: string): Promise<Workspace> {
  return withStore((store) => {
    const wsId = existingId || "ws_demo_default";
    // If default demo exists and caller isn't explicitly resetting, return it
    const found = store.workspaces.find((w) => w.id === wsId && w.mode === "demo");
    if (found) {
      return found;
    }

    const seed = createDemoSeedData(wsId);
    store.workspaces.push(seed.workspace);
    store.contacts.push(...seed.contacts);
    store.templates.push(...seed.templates);
    store.campaigns.push(...seed.campaigns);
    store.messages.push(...seed.messages);
    store.inbox.push(...seed.inbox);
    store.webhookLogs.push(...seed.webhookLogs);
    return seed.workspace;
  });
}

export async function resetDemoWorkspaceData(workspaceId: string): Promise<Workspace | null> {
  return withStore((store) => {
    const found = store.workspaces.find((w) => w.id === workspaceId && w.mode === "demo");
    if (!found) return null;
    store.workspaces = store.workspaces.filter((w) => w.id !== workspaceId);
    store.contacts = store.contacts.filter((c) => c.workspaceId !== workspaceId);
    store.templates = store.templates.filter((t) => t.workspaceId !== workspaceId);
    store.campaigns = store.campaigns.filter((c) => c.workspaceId !== workspaceId);
    store.messages = store.messages.filter((m) => m.workspaceId !== workspaceId);
    store.inbox = store.inbox.filter((m) => m.workspaceId !== workspaceId);
    store.webhookLogs = store.webhookLogs.filter((l) => l.workspaceId !== workspaceId);

    const seed = createDemoSeedData(workspaceId);
    store.workspaces.push(seed.workspace);
    store.contacts.push(...seed.contacts);
    store.templates.push(...seed.templates);
    store.campaigns.push(...seed.campaigns);
    store.messages.push(...seed.messages);
    store.inbox.push(...seed.inbox);
    store.webhookLogs.push(...seed.webhookLogs);
    return seed.workspace;
  });
}

export function getDashboardSummary(workspaceId: string): DashboardSummary {
  const store = readStore();
  const campaigns = store.campaigns
    .filter((c) => c.workspaceId === workspaceId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const messages = store.messages.filter((m) => m.workspaceId === workspaceId);
  const contacts = store.contacts.filter((c) => c.workspaceId === workspaceId);
  const templates = store.templates.filter((t) => t.workspaceId === workspaceId);
  const inbox = store.inbox.filter((i) => i.workspaceId === workspaceId);
  const logs = store.webhookLogs
    .filter((l) => l.workspaceId === workspaceId)
    .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());

  const stats = computeCampaignStats(messages);

  // Build 7-day rolling series
  const dailyMap = new Map<
    string,
    { date: string; label: string; sent: number; delivered: number; read: number; failed: number; replied: number }
  >();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, {
      date: key,
      label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
      replied: 0,
    });
  }

  for (const m of messages) {
    const ts = m.sentAt || m.failedAt || m.queuedAt;
    const key = ts.slice(0, 10);
    const bucket = dailyMap.get(key);
    if (!bucket) continue;
    if (m.status === "failed") {
      bucket.failed++;
    } else if (m.status !== "queued") {
      bucket.sent++;
    }
    if (m.deliveredAt || m.status === "delivered" || m.status === "read") {
      bucket.delivered++;
    }
    if (m.readAt || m.status === "read") {
      bucket.read++;
    }
    if (m.repliedAt) {
      bucket.replied++;
    }
  }

  const recentCampaigns = campaigns.slice(0, 6).map((c) => {
    const cmpMsgs = messages.filter((m) => m.campaignId === c.id);
    return { ...c, stats: computeCampaignStats(cmpMsgs) };
  });

  return {
    stats,
    totalCampaigns: campaigns.length,
    activeCampaigns: campaigns.filter((c) => c.status === "sending" || c.status === "scheduled").length,
    totalContacts: contacts.length,
    optedOutContacts: contacts.filter((c) => c.optedOut).length,
    approvedTemplates: templates.filter((t) => t.status === "APPROVED").length,
    unreadInbox: inbox.filter((i) => i.direction === "inbound" && !i.readByAgent).length,
    dailySeries: Array.from(dailyMap.values()),
    recentCampaigns,
    recentEvents: logs.slice(0, 10),
  };
}

const STATUS_RANK: Record<MessageStatus, number> = {
  queued: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  failed: 4,
};

export async function applyMessageStatusUpdate(params: {
  workspaceId?: string;
  wamid?: string;
  campaignMessageId?: string;
  status: MessageStatus;
  errorCode?: string;
  errorTitle?: string;
  timestampIso?: string;
  rawPayload?: unknown;
  eventType?: WebhookLog["eventType"];
}): Promise<CampaignMessage | null> {
  return withStore((store) => {
    const now = params.timestampIso || new Date().toISOString();
    const msg = store.messages.find((m) => {
      if (params.workspaceId && m.workspaceId !== params.workspaceId) return false;
      if (params.campaignMessageId && m.id === params.campaignMessageId) return true;
      if (params.wamid && m.wamid === params.wamid) return true;
      return false;
    });

    if (!msg) return null;

    // Preserve highest delivery progression (unless marking failed from queued/sent)
    if (params.status === "failed") {
      if (msg.status !== "read" && msg.status !== "delivered") {
        msg.status = "failed";
        msg.failedAt = msg.failedAt || now;
        msg.errorCode = params.errorCode || msg.errorCode;
        msg.errorTitle = params.errorTitle || msg.errorTitle;
      }
    } else if (STATUS_RANK[params.status] >= STATUS_RANK[msg.status] || msg.status === "failed") {
      msg.status = params.status;
      if (params.status === "sent") msg.sentAt = msg.sentAt || now;
      if (params.status === "delivered") {
        msg.sentAt = msg.sentAt || now;
        msg.deliveredAt = msg.deliveredAt || now;
      }
      if (params.status === "read") {
        msg.sentAt = msg.sentAt || now;
        msg.deliveredAt = msg.deliveredAt || now;
        msg.readAt = msg.readAt || now;
      }
    }
    msg.updatedAt = now;

    store.webhookLogs.unshift({
      id: generateId("wh"),
      workspaceId: msg.workspaceId,
      eventType: params.eventType || (params.status === "failed" ? "error" : "status"),
      summary:
        params.status === "failed"
          ? `Failed for +${msg.recipientPhone} (${params.errorCode || "error"})`
          : `${msg.recipientName} — ${params.status.toUpperCase()}`,
      wamid: msg.wamid,
      status: params.status,
      phone: msg.recipientPhone,
      payload: params.rawPayload ?? {
        wamid: msg.wamid,
        status: params.status,
        recipient_id: msg.recipientPhone,
      },
      receivedAt: now,
    });

    // Cap logs per workspace to avoid unbounded JSON growth
    const wsLogs = store.webhookLogs.filter((l) => l.workspaceId === msg.workspaceId);
    if (wsLogs.length > 200) {
      const keepIds = new Set(wsLogs.slice(0, 200).map((l) => l.id));
      store.webhookLogs = store.webhookLogs.filter(
        (l) => l.workspaceId !== msg.workspaceId || keepIds.has(l.id)
      );
    }

    return msg;
  });
}

export async function recordInboundReply(params: {
  workspaceId: string;
  fromPhone: string;
  contactName?: string;
  text: string;
  wamid?: string;
  timestampIso?: string;
  rawPayload?: unknown;
  eventType?: WebhookLog["eventType"];
}): Promise<InboxMessage> {
  return withStore((store) => {
    const now = params.timestampIso || new Date().toISOString();
    const cleanPhone = normalizePhone(params.fromPhone) || params.fromPhone;
    const optedOut = isOptOutKeyword(params.text);

    // Match contact
    let contact = store.contacts.find(
      (c) => c.workspaceId === params.workspaceId && c.phone === cleanPhone
    );
    if (contact && optedOut) {
      contact.optedOut = true;
      contact.optedOutAt = now;
    }

    // Match most recent campaign message sent to this phone
    const latestCampaignMsg = store.messages
      .filter((m) => m.workspaceId === params.workspaceId && m.recipientPhone === cleanPhone)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];

    if (latestCampaignMsg) {
      latestCampaignMsg.repliedAt = now;
      latestCampaignMsg.lastReplyText = params.text;
      if (latestCampaignMsg.status === "sent" || latestCampaignMsg.status === "delivered") {
        latestCampaignMsg.status = "read";
        latestCampaignMsg.deliveredAt = latestCampaignMsg.deliveredAt || now;
        latestCampaignMsg.readAt = latestCampaignMsg.readAt || now;
      }
      latestCampaignMsg.updatedAt = now;
    }

    const entry: InboxMessage = {
      id: generateId("inb"),
      workspaceId: params.workspaceId,
      campaignId: latestCampaignMsg?.campaignId,
      campaignMessageId: latestCampaignMsg?.id,
      contactPhone: cleanPhone,
      contactName: params.contactName || contact?.name || `+${cleanPhone}`,
      direction: "inbound",
      text: params.text,
      wamid: params.wamid,
      timestamp: now,
      readByAgent: false,
      isOptOutKeyword: optedOut,
    };

    store.inbox.unshift(entry);
    store.webhookLogs.unshift({
      id: generateId("wh"),
      workspaceId: params.workspaceId,
      eventType: params.eventType || "message",
      summary: optedOut
        ? `OPT-OUT received from +${cleanPhone} ("${params.text}")`
        : `Reply from ${entry.contactName}: "${params.text.slice(0, 60)}"`,
      wamid: params.wamid,
      status: optedOut ? "opt_out" : "replied",
      phone: cleanPhone,
      payload: params.rawPayload ?? { from: cleanPhone, text: params.text },
      receivedAt: now,
    });

    return entry;
  });
}

export async function recordLinkClick(trackingCode: string): Promise<string | null> {
  return withStore((store) => {
    const msg = store.messages.find((m) => m.trackingCode === trackingCode);
    if (!msg) return null;
    const campaign = store.campaigns.find((c) => c.id === msg.campaignId);
    if (!campaign?.trackedTargetUrl) return null;

    const now = new Date().toISOString();
    msg.clickedAt = msg.clickedAt || now;
    msg.clickCount = (msg.clickCount || 0) + 1;
    if (msg.status === "sent" || msg.status === "delivered") {
      msg.status = "read";
      msg.deliveredAt = msg.deliveredAt || now;
      msg.readAt = msg.readAt || now;
    }
    msg.updatedAt = now;

    store.webhookLogs.unshift({
      id: generateId("wh"),
      workspaceId: msg.workspaceId,
      eventType: "status",
      summary: `${msg.recipientName} clicked tracked campaign link`,
      wamid: msg.wamid,
      status: "clicked",
      phone: msg.recipientPhone,
      payload: { trackingCode, targetUrl: campaign.trackedTargetUrl, phone: msg.recipientPhone },
      receivedAt: now,
    });

    return campaign.trackedTargetUrl;
  });
}

export function getWorkspaceContacts(workspaceId: string): Contact[] {
  return readStore()
    .contacts.filter((c) => c.workspaceId === workspaceId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getWorkspaceTemplates(workspaceId: string): MessageTemplate[] {
  return readStore()
    .templates.filter((t) => t.workspaceId === workspaceId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getWorkspaceCampaigns(workspaceId: string): Array<Campaign & { stats: ReturnType<typeof computeCampaignStats> }> {
  const store = readStore();
  return store.campaigns
    .filter((c) => c.workspaceId === workspaceId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((c) => ({
      ...c,
      stats: computeCampaignStats(store.messages.filter((m) => m.campaignId === c.id)),
    }));
}

export function getCampaignDetail(
  workspaceId: string,
  campaignId: string
): { campaign: Campaign; messages: CampaignMessage[]; stats: ReturnType<typeof computeCampaignStats> } | null {
  const store = readStore();
  const campaign = store.campaigns.find(
    (c) => c.id === campaignId && c.workspaceId === workspaceId
  );
  if (!campaign) return null;
  const messages = store.messages
    .filter((m) => m.campaignId === campaignId && m.workspaceId === workspaceId)
    .sort((a, b) => a.recipientName.localeCompare(b.recipientName));
  return {
    campaign,
    messages,
    stats: computeCampaignStats(messages),
  };
}
