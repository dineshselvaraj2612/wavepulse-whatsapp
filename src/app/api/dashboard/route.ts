import { NextResponse } from "next/server";
import { getActiveWorkspace } from "@/lib/auth";
import { getDashboardSummary, toSafeWorkspace } from "@/lib/store";

export async function GET() {
  const ws = await getActiveWorkspace();
  if (!ws) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = getDashboardSummary(ws.id);
  return NextResponse.json({
    workspace: toSafeWorkspace(ws),
    ...summary,
  });
}
