export type WorkspaceMode = "live" | "demo";

export interface Workspace {
  id: string;
  businessName: string;
  mode: WorkspaceMode;
  phoneNumberId: string;
  wabaId: string;
  /** Encrypted AES-256-GCM string in live mode; empty in demo mode */
  encryptedAccessToken: string;
  accessTokenMasked: string;
  webhookVerifyToken: string;
  graphVersion: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  qualityRating?: "GREEN" | "YELLOW" | "RED" | "UNKNOWN";
  messagingLimitTier?: string;
  createdAt: string;
  lastVerifiedAt?: string;
}

export interface SafeWorkspace {
  id: string;
  businessName: string;
  mode: WorkspaceMode;
  phoneNumberId: string;
  wabaId: string;
  accessTokenMasked: string;
  webhookVerifyToken: string;
  graphVersion: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  qualityRating?: "GREEN" | "YELLOW" | "RED" | "UNKNOWN";
  messagingLimitTier?: string;
  createdAt: string;
  lastVerifiedAt?: string;
}

export interface Contact {
  id: string;
  workspaceId: string;
  name: string;
  phone: string; // E.164 digits without leading '+'
  email?: string;
  tags: string[];
  attributes: Record<string, string>;
  optedOut: boolean;
  optedOutAt?: string;
  createdAt: string;
}

export type TemplateCategory = "MARKETING" | "UTILITY" | "AUTHENTICATION";
export type TemplateStatus = "APPROVED" | "PENDING" | "REJECTED" | "PAUSED";

export interface TemplateButton {
  type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER";
  text: string;
  url?: string;
  phoneNumber?: string;
}

export interface MessageTemplate {
  id: string;
  workspaceId: string;
  metaTemplateId?: string;
  name: string;
  category: TemplateCategory;
  language: string;
  status: TemplateStatus;
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttons: TemplateButton[];
  /** Detected placeholder numbers like [1, 2] */
  variables: number[];
  updatedAt: string;
}

export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "sending"
  | "completed"
  | "paused"
  | "failed";

export type VariableMappingType = "static" | "name" | "phone" | "email" | "attribute";

export interface VariableMapping {
  index: number;
  type: VariableMappingType;
  value: string; // static text or attribute key
}

export interface Campaign {
  id: string;
  workspaceId: string;
  name: string;
  templateId: string;
  templateName: string;
  templateLanguage: string;
  templateBody: string;
  variableMappings: VariableMapping[];
  trackedTargetUrl?: string;
  batchDelayMs: number;
  skipOptedOut: boolean;
  status: CampaignStatus;
  totalRecipients: number;
  scheduledAt?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export type MessageStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export interface CampaignMessage {
  id: string;
  workspaceId: string;
  campaignId: string;
  contactId?: string;
  recipientName: string;
  recipientPhone: string;
  resolvedVariables: string[];
  renderedBody: string;
  wamid?: string;
  status: MessageStatus;
  errorCode?: string;
  errorTitle?: string;
  trackingCode?: string;
  clickedAt?: string;
  clickCount: number;
  repliedAt?: string;
  lastReplyText?: string;
  queuedAt: string;
  sentAt?: string;
  deliveredAt?: string;
  readAt?: string;
  failedAt?: string;
  updatedAt: string;
}

export interface InboxMessage {
  id: string;
  workspaceId: string;
  campaignId?: string;
  campaignMessageId?: string;
  contactPhone: string;
  contactName: string;
  direction: "inbound" | "outbound";
  text: string;
  wamid?: string;
  timestamp: string;
  readByAgent: boolean;
  isOptOutKeyword?: boolean;
}

export interface WebhookLog {
  id: string;
  workspaceId: string;
  eventType: "status" | "message" | "verification" | "simulation" | "error";
  summary: string;
  wamid?: string;
  status?: string;
  phone?: string;
  payload: unknown;
  receivedAt: string;
}

export interface StoreData {
  workspaces: Workspace[];
  contacts: Contact[];
  templates: MessageTemplate[];
  campaigns: Campaign[];
  messages: CampaignMessage[];
  inbox: InboxMessage[];
  webhookLogs: WebhookLog[];
}

export interface CampaignStats {
  total: number;
  queued: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  replied: number;
  clicked: number;
  totalClicks: number;
  deliveryRate: number;
  readRate: number;
  replyRate: number;
  clickRate: number;
  failureRate: number;
}

export interface DashboardSummary {
  stats: CampaignStats;
  totalCampaigns: number;
  activeCampaigns: number;
  totalContacts: number;
  optedOutContacts: number;
  approvedTemplates: number;
  unreadInbox: number;
  dailySeries: Array<{
    date: string;
    label: string;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    replied: number;
  }>;
  recentCampaigns: Array<Campaign & { stats: CampaignStats }>;
  recentEvents: WebhookLog[];
}
