# WavePulse — Official WhatsApp Cloud API Bulk Sender & Tracker

A sellable, multi-tenant Next.js SaaS interface built for the **official Meta WhatsApp Business Cloud API**. Clients log in with their **own Meta API credentials**, send personalized bulk template campaigns, and track **sent, delivered, read receipts, replies, failures, and link clicks** in real time.

## Features Included

- **Multi-Tenant Client Login (`/login`)**
  - Clients connect using their own **Phone Number ID**, **WhatsApp Business Account ID (WABA ID)**, and **Permanent System User Access Token** (verified live against Meta Graph API `v21.0`).
  - Tokens are encrypted server-side with `AES-256-GCM` and masked in all UI/API responses.
  - One-click **Interactive Demo Workspace** to evaluate the full platform before entering live Meta credentials.
- **Analytics & Live Tracking Dashboard (`/`)**
  - Auto-refreshing KPI cards: Messages Sent, Delivered (%), Read Receipts (%), Tracked Link Clicks (CTR %), Replies (%), and Failed/Undelivered (%).
  - 7-day trend chart & delivery/engagement funnel.
  - Live webhook activity feed.
- **Bulk Campaign Wizard (`/campaigns/new`)**
  - Upload CSV, paste numbers, or target saved contacts/tags.
  - Sync & choose **APPROVED** Meta templates, map `{{1}}`, `{{2}}` variables, and attach tracked redirect URLs (`/r/[code]`).
  - Live WhatsApp phone preview, rate-limit delay control, deduplication, and automatic `STOP` opt-out suppression.
- **Recipient-Level Tracking Reports (`/campaigns/[id]`)**
  - Exact Meta `wamid`, sent/delivered/read timestamps, failure error codes & reasons, reply snippets, link click counts, **Retry Failed**, and **CSV Export**.
- **Template Manager (`/templates`)** — Sync approved templates from Meta or submit new templates directly.
- **Contacts & Opt-Out Compliance (`/contacts`)** — CSV import, tags, search, manual opt-out toggles, and CSV export.
- **Two-Way Shared Inbox (`/inbox`)** — View replies tied to campaigns, auto-detect `STOP` opt-outs, and reply within Meta's 24-hour customer care window.
- **Official Meta Webhook Receiver (`/api/webhooks/whatsapp`)** — Handles `GET` hub.challenge verification and `POST` delivery/read/failed statuses & inbound replies, plus a built-in **Webhook Event Simulator** on `/settings`.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. You will be directed to `/login` where you can either connect a real Meta WhatsApp Cloud API account or click **Launch Interactive Demo Workspace**.

## Environment Variables (Optional)

Copy `.env.example` to `.env.local` for production deployment:

```env
SESSION_SECRET=your-long-random-secret
NEXT_PUBLIC_APP_URL=https://app.yourdomain.com
DEFAULT_GRAPH_VERSION=v21.0
```

## Connecting Live Meta Webhooks

1. After logging in, open **Meta API & Webhooks** (`/settings`).
2. Copy your **Callback URL** (`https://<your-domain>/api/webhooks/whatsapp`) and **Verify Token**.
3. In **Meta Developers → Your App → WhatsApp → Configuration → Webhook**, paste both values and click **Verify and Save**.
4. Subscribe to the **`messages`** webhook field.

> **Local Testing Tip:** Meta requires a public HTTPS URL for webhooks. Run `ngrok http 3000` (or Cloudflare Tunnel) when testing live receipts locally.
