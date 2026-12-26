import { getDecryptedAccessToken } from "./auth";
import { sendMetaTemplateMessage } from "./meta";
import {
  applyMessageStatusUpdate,
  getStoreSnapshot,
  recordInboundReply,
  withStore,
} from "./store";
import type { CampaignMessage } from "./types";

const SAMPLE_REPLIES = [
  "Thanks! Interested in this offer.",
  "Can you share more details?",
  "Awesome, just checked it out!",
  "Order confirmed, thank you!",
  "Is this valid through the weekend?",
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function simulateDemoReceiptProgression(workspaceId: string, messages: CampaignMessage[]) {
  messages.forEach((msg, index) => {
    const roll = Math.random();
    const baseDelay = 1200 + index * 380;

    // 9% realistic failure rate in simulator
    if (roll < 0.09) {
      setTimeout(() => {
        void applyMessageStatusUpdate({
          workspaceId,
          campaignMessageId: msg.id,
          status: "failed",
          errorCode: index % 2 === 0 ? "131026" : "131049",
          errorTitle:
            index % 2 === 0
              ? "Message undeliverable (recipient not on WhatsApp)"
              : "Ecosystem engagement limit reached",
          eventType: "simulation",
        });
      }, baseDelay);
      return;
    }

    // Delivered
    setTimeout(() => {
      void applyMessageStatusUpdate({
        workspaceId,
        campaignMessageId: msg.id,
        status: "delivered",
        eventType: "simulation",
      });
    }, baseDelay);

    // 72% read rate
    if (roll > 0.28) {
      setTimeout(() => {
        void applyMessageStatusUpdate({
          workspaceId,
          campaignMessageId: msg.id,
          status: "read",
          eventType: "simulation",
        });
      }, baseDelay + 2400 + Math.floor(Math.random() * 2500));

      // 20% reply rate among read messages
      if (roll > 0.78) {
        const reply = SAMPLE_REPLIES[index % SAMPLE_REPLIES.length];
        setTimeout(() => {
          void recordInboundReply({
            workspaceId,
            fromPhone: msg.recipientPhone,
            contactName: msg.recipientName,
            text: reply,
            wamid: `${msg.wamid || msg.id}_reply`,
            eventType: "simulation",
          });
        }, baseDelay + 5200 + Math.floor(Math.random() * 2000));
      }
    }
  });
}

/**
 * Dispatches queued messages for a campaign either to the live Meta WhatsApp Cloud API
 * or via the interactive Demo Simulator.
 */
export async function dispatchCampaign(
  workspaceId: string,
  campaignId: string,
  onlyFailedRetry = false
): Promise<{ processed: number; sent: number; failed: number }> {
  const snapshot = getStoreSnapshot();
  const ws = snapshot.workspaces.find((w) => w.id === workspaceId);
  const campaign = snapshot.campaigns.find(
    (c) => c.id === campaignId && c.workspaceId === workspaceId
  );

  if (!ws || !campaign) {
    throw new Error("Campaign or workspace not found");
  }

  const targetMessages = snapshot.messages.filter((m) => {
    if (m.campaignId !== campaignId || m.workspaceId !== workspaceId) return false;
    return onlyFailedRetry ? m.status === "failed" : m.status === "queued";
  });

  if (targetMessages.length === 0) {
    return { processed: 0, sent: 0, failed: 0 };
  }

  await withStore((store) => {
    const cmp = store.campaigns.find((c) => c.id === campaignId);
    if (cmp) {
      cmp.status = "sending";
      cmp.startedAt = cmp.startedAt || new Date().toISOString();
    }
    if (onlyFailedRetry) {
      for (const m of store.messages) {
        if (m.campaignId === campaignId && m.status === "failed") {
          m.status = "queued";
          m.errorCode = undefined;
          m.errorTitle = undefined;
          m.failedAt = undefined;
          m.updatedAt = new Date().toISOString();
        }
      }
    }
  });

  let sentCount = 0;
  let failedCount = 0;
  const demoDispatched: CampaignMessage[] = [];
  const accessToken = ws.mode === "live" ? getDecryptedAccessToken(ws) : "";

  for (let i = 0; i < targetMessages.length; i++) {
    const msg = targetMessages[i];

    // Check if campaign was paused mid-send
    const latestCampaign = getStoreSnapshot().campaigns.find((c) => c.id === campaignId);
    if (latestCampaign?.status === "paused") {
      break;
    }

    if (ws.mode === "live") {
      const result = await sendMetaTemplateMessage({
        phoneNumberId: ws.phoneNumberId,
        accessToken,
        graphVersion: ws.graphVersion,
        to: msg.recipientPhone,
        templateName: campaign.templateName,
        language: campaign.templateLanguage,
        bodyVariables: msg.resolvedVariables,
      });

      const now = new Date().toISOString();
      if (result.ok) {
        sentCount++;
        await withStore((store) => {
          const target = store.messages.find((m) => m.id === msg.id);
          if (target) {
            target.wamid = result.wamid;
            target.status = "sent";
            target.sentAt = now;
            target.updatedAt = now;
          }
          store.webhookLogs.unshift({
            id: `wh_send_${Date.now()}_${i}`,
            workspaceId,
            eventType: "status",
            summary: `Dispatched to +${msg.recipientPhone} (${result.wamid.slice(0, 18)}...)`,
            wamid: result.wamid,
            status: "sent",
            phone: msg.recipientPhone,
            payload: { campaignId, wamid: result.wamid, to: msg.recipientPhone },
            receivedAt: now,
          });
        });
      } else {
        failedCount++;
        await withStore((store) => {
          const target = store.messages.find((m) => m.id === msg.id);
          if (target) {
            target.status = "failed";
            target.failedAt = now;
            target.errorCode = result.error.code ? String(result.error.code) : "API_ERR";
            target.errorTitle = result.error.message;
            target.updatedAt = now;
          }
          store.webhookLogs.unshift({
            id: `wh_err_${Date.now()}_${i}`,
            workspaceId,
            eventType: "error",
            summary: `Meta API failed for +${msg.recipientPhone}: ${result.error.message}`,
            status: "failed",
            phone: msg.recipientPhone,
            payload: { campaignId, error: result.error, to: msg.recipientPhone },
            receivedAt: now,
          });
        });
      }
    } else {
      // Demo Mode: mark sent immediately and trigger asynchronous simulated receipts
      const now = new Date().toISOString();
      const fakeWamid = `wamid.DEMO${Date.now().toString(36)}${i}`;
      sentCount++;
      await withStore((store) => {
        const target = store.messages.find((m) => m.id === msg.id);
        if (target) {
          target.wamid = fakeWamid;
          target.status = "sent";
          target.sentAt = now;
          target.updatedAt = now;
          demoDispatched.push({ ...target });
        }
      });
    }

    if (i < targetMessages.length - 1 && campaign.batchDelayMs > 0) {
      await sleep(Math.min(campaign.batchDelayMs, ws.mode === "demo" ? 60 : 2000));
    }
  }

  await withStore((store) => {
    const cmp = store.campaigns.find((c) => c.id === campaignId);
    if (cmp && cmp.status !== "paused") {
      cmp.status = sentCount === 0 && failedCount > 0 ? "failed" : "completed";
      cmp.completedAt = new Date().toISOString();
    }
  });

  if (ws.mode === "demo" && demoDispatched.length > 0) {
    simulateDemoReceiptProgression(workspaceId, demoDispatched);
  }

  return { processed: targetMessages.length, sent: sentCount, failed: failedCount };
}
