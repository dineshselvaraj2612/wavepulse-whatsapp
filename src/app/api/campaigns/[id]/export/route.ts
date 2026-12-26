import { NextResponse } from "next/server";
import { getActiveWorkspace } from "@/lib/auth";
import { getCampaignDetail } from "@/lib/store";
import { escapeCsvCell } from "@/lib/utils";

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

  const headers = [
    "Recipient Name",
    "Phone",
    "Status",
    "Meta WAMID",
    "Sent At",
    "Delivered At",
    "Read At",
    "Failed At",
    "Error Code",
    "Error Reason",
    "Link Clicks",
    "First Clicked At",
    "Replied At",
    "Last Reply",
    "Rendered Message",
  ];

  const rows = detail.messages.map((m) =>
    [
      m.recipientName,
      `+${m.recipientPhone}`,
      m.status.toUpperCase(),
      m.wamid || "",
      m.sentAt || "",
      m.deliveredAt || "",
      m.readAt || "",
      m.failedAt || "",
      m.errorCode || "",
      m.errorTitle || "",
      m.clickCount || 0,
      m.clickedAt || "",
      m.repliedAt || "",
      m.lastReplyText || "",
      m.renderedBody,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  const csv = [headers.join(","), ...rows].join("\r\n");
  const safeName = detail.campaign.name.replace(/[^a-z0-9-_]+/gi, "_").slice(0, 40);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeName}_report.csv"`,
    },
  });
}
