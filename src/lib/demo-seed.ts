import type {
  Campaign,
  CampaignMessage,
  Contact,
  InboxMessage,
  MessageTemplate,
  WebhookLog,
  Workspace,
} from "./types";
import { extractTemplateVariables, generateShortCode, renderTemplateBody } from "./utils";

function daysAgo(days: number, hoursOffset = 0): string {
  const d = new Date(Date.now() - days * 86400_000 - hoursOffset * 3600_000);
  return d.toISOString();
}

export function createDemoSeedData(workspaceId: string): {
  workspace: Workspace;
  contacts: Contact[];
  templates: MessageTemplate[];
  campaigns: Campaign[];
  messages: CampaignMessage[];
  inbox: InboxMessage[];
  webhookLogs: WebhookLog[];
} {
  const workspace: Workspace = {
    id: workspaceId,
    businessName: "Aurora Commerce (Demo)",
    mode: "demo",
    phoneNumberId: "109876543210987",
    wabaId: "209876543210987",
    encryptedAccessToken: "",
    accessTokenMasked: "DEMO••••••MODE",
    webhookVerifyToken: "wavepulse_demo_verify_2026",
    graphVersion: "v21.0",
    displayPhoneNumber: "+1 (555) 019-2834",
    verifiedName: "Aurora Commerce Official",
    qualityRating: "GREEN",
    messagingLimitTier: "TIER_10K",
    createdAt: daysAgo(14),
    lastVerifiedAt: daysAgo(0, 1),
  };

  const rawContacts = [
    { name: "Aarav Sharma", phone: "919876501001", email: "aarav@example.com", tags: ["VIP", "Repeat Buyer"], city: "Mumbai", code: "VIP25" },
    { name: "Priya Nair", phone: "919876501002", email: "priya@example.com", tags: ["VIP", "Newsletter"], city: "Bengaluru", code: "VIP25" },
    { name: "Marcus Chen", phone: "14155550103", email: "marcus@example.com", tags: ["Leads", "Webinar"], city: "San Francisco", code: "WELCOME15" },
    { name: "Sofia Rodriguez", phone: "13055550104", email: "sofia@example.com", tags: ["Repeat Buyer"], city: "Miami", code: "FLASH20" },
    { name: "Liam O'Connor", phone: "447700900105", email: "liam@example.com", tags: ["VIP"], city: "London", code: "VIP25" },
    { name: "Ananya Verma", phone: "919876501006", email: "ananya@example.com", tags: ["Leads"], city: "Delhi", code: "WELCOME15" },
    { name: "Noah Patel", phone: "16465550107", email: "noah@example.com", tags: ["Repeat Buyer", "VIP"], city: "New York", code: "VIP25" },
    { name: "Emma Watson", phone: "447700900108", email: "emma@example.com", tags: ["Newsletter"], city: "Manchester", code: "FLASH20" },
    { name: "Kabir Mehta", phone: "919876501009", email: "kabir@example.com", tags: ["Cart Abandon"], city: "Pune", code: "SAVE10" },
    { name: "Chloe Dubois", phone: "33612345610", email: "chloe@example.com", tags: ["VIP"], city: "Paris", code: "VIP25" },
    { name: "Rohan Kapoor", phone: "919876501011", email: "rohan@example.com", tags: ["Leads"], city: "Hyderabad", code: "WELCOME15" },
    { name: "Maya Lin", phone: "65812345612", email: "maya@example.com", tags: ["Repeat Buyer"], city: "Singapore", code: "FLASH20" },
    { name: "Ethan Brooks", phone: "12125550113", email: "ethan@example.com", tags: ["Cart Abandon"], city: "Chicago", code: "SAVE10" },
    { name: "Diya Reddy", phone: "919876501014", email: "diya@example.com", tags: ["VIP", "Newsletter"], city: "Chennai", code: "VIP25" },
    { name: "Lucas Weber", phone: "491512345615", email: "lucas@example.com", tags: ["Leads"], city: "Berlin", code: "WELCOME15" },
    { name: "Hannah Kim", phone: "821012345616", email: "hannah@example.com", tags: ["Repeat Buyer"], city: "Seoul", code: "FLASH20" },
    { name: "Vikram Joshi", phone: "919876501017", email: "vikram@example.com", tags: ["Cart Abandon"], city: "Jaipur", code: "SAVE10" },
    { name: "Isabella Rossi", phone: "39312345618", email: "isabella@example.com", tags: ["VIP"], city: "Milan", code: "VIP25" },
    { name: "Daniel Wright", phone: "61412345619", email: "daniel@example.com", tags: ["Newsletter"], city: "Sydney", code: "FLASH20", optedOut: true },
    { name: "Zoya Khan", phone: "971501234620", email: "zoya@example.com", tags: ["VIP", "Repeat Buyer"], city: "Dubai", code: "VIP25" },
  ];

  const contacts: Contact[] = rawContacts.map((c, idx) => ({
    id: `cnt_demo_${idx + 1}`,
    workspaceId,
    name: c.name,
    phone: c.phone,
    email: c.email,
    tags: c.tags,
    attributes: { city: c.city, coupon: c.code },
    optedOut: Boolean(c.optedOut),
    optedOutAt: c.optedOut ? daysAgo(4) : undefined,
    createdAt: daysAgo(12 - Math.floor(idx / 3)),
  }));

  const tpl1Body =
    "Hi {{1}}! Our Festive Flash Sale is live for the next 24 hours. Use code {{2}} at checkout for an extra discount before {{3}}.";
  const tpl2Body =
    "Hello {{1}}, your order #{{2}} has been shipped and is scheduled to arrive by {{3}}. Tap below to track your package live.";
  const tpl3Body =
    "Hey {{1}}, we noticed you left items in your cart! Complete your order today with code {{2}} for free express shipping.";
  const tpl4Body =
    "Reminder: Hi {{1}}, our live demo session starts at {{2}}. Reply YES if you need the joining link sent again.";

  const templates: MessageTemplate[] = [
    {
      id: "tpl_demo_1",
      workspaceId,
      metaTemplateId: "849201938471",
      name: "festive_flash_sale",
      category: "MARKETING",
      language: "en_US",
      status: "APPROVED",
      headerText: "24-Hour Flash Sale",
      bodyText: tpl1Body,
      footerText: "Reply STOP to unsubscribe",
      buttons: [
        { type: "URL", text: "Shop Now", url: "https://example.com/sale" },
        { type: "QUICK_REPLY", text: "View Best Sellers" },
      ],
      variables: extractTemplateVariables(tpl1Body),
      updatedAt: daysAgo(8),
    },
    {
      id: "tpl_demo_2",
      workspaceId,
      metaTemplateId: "849201938472",
      name: "order_shipping_update",
      category: "UTILITY",
      language: "en_US",
      status: "APPROVED",
      headerText: "Order Dispatched",
      bodyText: tpl2Body,
      footerText: "Aurora Commerce Support",
      buttons: [{ type: "URL", text: "Track Order", url: "https://example.com/track" }],
      variables: extractTemplateVariables(tpl2Body),
      updatedAt: daysAgo(6),
    },
    {
      id: "tpl_demo_3",
      workspaceId,
      metaTemplateId: "849201938473",
      name: "cart_recovery_offer",
      category: "MARKETING",
      language: "en_US",
      status: "APPROVED",
      headerText: "Still thinking it over?",
      bodyText: tpl3Body,
      footerText: "Reply STOP to opt out",
      buttons: [
        { type: "URL", text: "Complete Checkout", url: "https://example.com/cart" },
        { type: "QUICK_REPLY", text: "Need Help" },
      ],
      variables: extractTemplateVariables(tpl3Body),
      updatedAt: daysAgo(5),
    },
    {
      id: "tpl_demo_4",
      workspaceId,
      metaTemplateId: "849201938474",
      name: "webinar_live_reminder",
      category: "UTILITY",
      language: "en_US",
      status: "PENDING",
      bodyText: tpl4Body,
      footerText: "Aurora Live Events",
      buttons: [{ type: "QUICK_REPLY", text: "YES, send link" }],
      variables: extractTemplateVariables(tpl4Body),
      updatedAt: daysAgo(1),
    },
  ];

  const campaigns: Campaign[] = [
    {
      id: "cmp_demo_1",
      workspaceId,
      name: "Festive Flash Sale — VIP Tier",
      templateId: "tpl_demo_1",
      templateName: "festive_flash_sale",
      templateLanguage: "en_US",
      templateBody: tpl1Body,
      variableMappings: [
        { index: 1, type: "name", value: "" },
        { index: 2, type: "attribute", value: "coupon" },
        { index: 3, type: "static", value: "Midnight Sunday" },
      ],
      trackedTargetUrl: "https://example.com/festive-sale",
      batchDelayMs: 120,
      skipOptedOut: true,
      status: "completed",
      totalRecipients: 19,
      startedAt: daysAgo(5, 2),
      completedAt: daysAgo(5, 1),
      createdAt: daysAgo(5, 3),
    },
    {
      id: "cmp_demo_2",
      workspaceId,
      name: "Order Dispatch Notifications",
      templateId: "tpl_demo_2",
      templateName: "order_shipping_update",
      templateLanguage: "en_US",
      templateBody: tpl2Body,
      variableMappings: [
        { index: 1, type: "name", value: "" },
        { index: 2, type: "static", value: "AWB-8841" },
        { index: 3, type: "static", value: "Tomorrow 6 PM" },
      ],
      trackedTargetUrl: "https://example.com/track",
      batchDelayMs: 80,
      skipOptedOut: true,
      status: "completed",
      totalRecipients: 12,
      startedAt: daysAgo(2, 5),
      completedAt: daysAgo(2, 4),
      createdAt: daysAgo(2, 6),
    },
    {
      id: "cmp_demo_3",
      workspaceId,
      name: "Weekend Cart Recovery Blast",
      templateId: "tpl_demo_3",
      templateName: "cart_recovery_offer",
      templateLanguage: "en_US",
      templateBody: tpl3Body,
      variableMappings: [
        { index: 1, type: "name", value: "" },
        { index: 2, type: "static", value: "SHIPFREE" },
      ],
      trackedTargetUrl: "https://example.com/cart",
      batchDelayMs: 150,
      skipOptedOut: true,
      status: "completed",
      totalRecipients: 14,
      startedAt: daysAgo(0, 6),
      completedAt: daysAgo(0, 5),
      createdAt: daysAgo(0, 7),
    },
  ];

  const messages: CampaignMessage[] = [];
  const inbox: InboxMessage[] = [];
  const webhookLogs: WebhookLog[] = [];

  const activeContacts = contacts.filter((c) => !c.optedOut);

  const buildMsgs = (
    campaign: Campaign,
    list: Contact[],
    baseDaysAgo: number,
    readCount: number,
    deliveredOnlyCount: number,
    sentOnlyCount: number,
    failIndices: number[],
    replyMap: Record<number, string>,
    clickIndices: number[]
  ) => {
    list.forEach((c, idx) => {
      const vars = campaign.variableMappings.map((vm) => {
        if (vm.type === "name") return c.name.split(" ")[0];
        if (vm.type === "phone") return c.phone;
        if (vm.type === "email") return c.email || "";
        if (vm.type === "attribute") return c.attributes[vm.value] || "VIP25";
        return vm.value;
      });
      const rendered = renderTemplateBody(campaign.templateBody, vars);
      const isFailed = failIndices.includes(idx);
      const isRead = !isFailed && idx < readCount;
      const isDelivered = !isFailed && !isRead && idx < readCount + deliveredOnlyCount;
      const isSent = !isFailed && !isRead && !isDelivered && idx < readCount + deliveredOnlyCount + sentOnlyCount;

      const status = isFailed
        ? "failed"
        : isRead
        ? "read"
        : isDelivered
        ? "delivered"
        : isSent
        ? "sent"
        : "delivered";

      const qAt = daysAgo(baseDaysAgo, 2 + (idx % 3) * 0.1);
      const sAt = isFailed ? undefined : daysAgo(baseDaysAgo, 1.9 + (idx % 3) * 0.1);
      const dAt =
        status === "delivered" || status === "read"
          ? daysAgo(baseDaysAgo, 1.85 + (idx % 4) * 0.08)
          : undefined;
      const rAt =
        status === "read" ? daysAgo(baseDaysAgo, 1.4 + (idx % 5) * 0.12) : undefined;
      const fAt = isFailed ? daysAgo(baseDaysAgo, 1.8) : undefined;

      const msgId = `msg_${campaign.id}_${idx + 1}`;
      const wamid = `wamid.HBgM${c.phone.slice(-6)}VAgARG${idx}${campaign.id.slice(-3)}`;
      const replyText = replyMap[idx];
      const clicked = clickIndices.includes(idx) && status === "read";

      messages.push({
        id: msgId,
        workspaceId,
        campaignId: campaign.id,
        contactId: c.id,
        recipientName: c.name,
        recipientPhone: c.phone,
        resolvedVariables: vars,
        renderedBody: rendered,
        wamid: isFailed ? undefined : wamid,
        status,
        errorCode: isFailed ? (idx % 2 === 0 ? "131026" : "131049") : undefined,
        errorTitle: isFailed
          ? idx % 2 === 0
            ? "Message undeliverable (recipient not on WhatsApp)"
            : "Ecosystem engagement limit reached"
          : undefined,
        trackingCode: generateShortCode(),
        clickedAt: clicked ? daysAgo(baseDaysAgo, 1.2) : undefined,
        clickCount: clicked ? (idx % 3 === 0 ? 2 : 1) : 0,
        repliedAt: replyText ? daysAgo(baseDaysAgo, 1.1) : undefined,
        lastReplyText: replyText,
        queuedAt: qAt,
        sentAt: sAt,
        deliveredAt: dAt,
        readAt: rAt,
        failedAt: fAt,
        updatedAt: rAt || dAt || sAt || fAt || qAt,
      });

      if (replyText) {
        inbox.push({
          id: `inb_${campaign.id}_${idx}`,
          workspaceId,
          campaignId: campaign.id,
          campaignMessageId: msgId,
          contactPhone: c.phone,
          contactName: c.name,
          direction: "inbound",
          text: replyText,
          wamid: `${wamid}_reply`,
          timestamp: daysAgo(baseDaysAgo, 1.1),
          readByAgent: baseDaysAgo > 1,
          isOptOutKeyword: false,
        });
      }

      if (idx < 3) {
        webhookLogs.push({
          id: `wh_${campaign.id}_${idx}`,
          workspaceId,
          eventType: isFailed ? "error" : "status",
          summary: isFailed
            ? `Failed for +${c.phone} (Error ${idx % 2 === 0 ? "131026" : "131049"})`
            : `${c.name} (${status.toUpperCase()})`,
          wamid: isFailed ? undefined : wamid,
          status,
          phone: c.phone,
          payload: {
            object: "whatsapp_business_account",
            entry: [
              {
                id: workspace.wabaId,
                changes: [
                  {
                    field: "messages",
                    value: {
                      messaging_product: "whatsapp",
                      statuses: [{ id: wamid, status, recipient_id: c.phone }],
                    },
                  },
                ],
              },
            ],
          },
          receivedAt: rAt || dAt || sAt || fAt || qAt,
        });
      }
    });
  };

  buildMsgs(
    campaigns[0],
    activeContacts,
    5,
    13,
    3,
    1,
    [17, 18],
    {
      0: "Thanks! Just placed an order using VIP25.",
      2: "Does this code work on annual bundles too?",
      4: "View Best Sellers",
    },
    [0, 1, 2, 4, 6, 9]
  );

  buildMsgs(
    campaigns[1],
    activeContacts.slice(0, 12),
    2,
    10,
    1,
    0,
    [11],
    {
      1: "Awesome, received the tracking link!",
      6: "Can you change delivery time to morning?",
    },
    [0, 1, 3, 5, 7, 8]
  );

  buildMsgs(
    campaigns[2],
    activeContacts.slice(0, 14),
    0,
    9,
    3,
    1,
    [13],
    {
      3: "Need Help — sizing guide please?",
      5: "Thanks for the free shipping code!",
    },
    [0, 2, 3, 5]
  );

  // Add one opt-out inbound message for realism
  inbox.push({
    id: "inb_optout_demo",
    workspaceId,
    contactPhone: "61412345619",
    contactName: "Daniel Wright",
    direction: "inbound",
    text: "STOP",
    wamid: "wamid.HBgMoptout01",
    timestamp: daysAgo(4),
    readByAgent: true,
    isOptOutKeyword: true,
  });

  webhookLogs.sort(
    (a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()
  );
  inbox.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return {
    workspace,
    contacts,
    templates,
    campaigns,
    messages,
    inbox,
    webhookLogs,
  };
}
