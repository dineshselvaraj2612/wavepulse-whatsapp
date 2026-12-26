import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import {
  createOrResetDemoWorkspace,
  resetDemoWorkspaceData,
  toSafeWorkspace,
} from "@/lib/store";

export async function POST(request: Request) {
  try {
    let reset = false;
    try {
      const body = (await request.json()) as { reset?: boolean };
      reset = Boolean(body?.reset);
    } catch {
      reset = false;
    }

    const ws = reset
      ? (await resetDemoWorkspaceData("ws_demo_default")) ||
        (await createOrResetDemoWorkspace("ws_demo_default"))
      : await createOrResetDemoWorkspace("ws_demo_default");

    await setSessionCookie(ws.id);
    return NextResponse.json({ workspace: toSafeWorkspace(ws) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to start demo workspace" },
      { status: 500 }
    );
  }
}
