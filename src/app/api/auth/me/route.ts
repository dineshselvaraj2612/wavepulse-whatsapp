import { NextResponse } from "next/server";
import { getActiveWorkspace, getDecryptedAccessToken } from "@/lib/auth";
import { verifyMetaCredentials } from "@/lib/meta";
import { toSafeWorkspace, withStore } from "@/lib/store";

export async function GET() {
  const ws = await getActiveWorkspace();
  if (!ws) {
    return NextResponse.json({ workspace: null }, { status: 401 });
  }
  return NextResponse.json({ workspace: toSafeWorkspace(ws) });
}

export async function PATCH() {
  const ws = await getActiveWorkspace();
  if (!ws) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (ws.mode === "demo") {
    return NextResponse.json({
      workspace: toSafeWorkspace(ws),
      verified: true,
      message: "Demo workspace health check passed.",
    });
  }

  const accessToken = getDecryptedAccessToken(ws);
  const res = await verifyMetaCredentials({
    phoneNumberId: ws.phoneNumberId,
    wabaId: ws.wabaId,
    accessToken,
    graphVersion: ws.graphVersion,
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: res.error.message, verified: false },
      { status: 400 }
    );
  }

  const updated = await withStore((store) => {
    const target = store.workspaces.find((w) => w.id === ws.id);
    if (!target) return null;
    target.displayPhoneNumber = res.info.displayPhoneNumber;
    target.verifiedName = res.info.verifiedName || target.businessName;
    target.qualityRating = res.info.qualityRating;
    target.messagingLimitTier = res.info.messagingLimitTier;
    target.lastVerifiedAt = new Date().toISOString();
    return target;
  });

  return NextResponse.json({
    workspace: updated ? toSafeWorkspace(updated) : toSafeWorkspace(ws),
    verified: true,
    message: "Meta Cloud API connection verified.",
  });
}
