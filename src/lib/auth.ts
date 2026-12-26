import { cookies, headers } from "next/headers";
import { decryptToken, signSessionValue, verifySessionValue } from "./crypto";
import { getWorkspaceById, toSafeWorkspace } from "./store";
import type { SafeWorkspace, Workspace } from "./types";

export const SESSION_COOKIE_NAME = "wavepulse_session";

export async function getActiveWorkspace(): Promise<Workspace | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const wid = verifySessionValue(raw);
  if (!wid) return null;
  return getWorkspaceById(wid);
}

export async function getActiveSafeWorkspace(): Promise<SafeWorkspace | null> {
  const ws = await getActiveWorkspace();
  return ws ? toSafeWorkspace(ws) : null;
}

export function getDecryptedAccessToken(ws: Workspace): string {
  if (ws.mode !== "live") return "";
  return decryptToken(ws.encryptedAccessToken);
}

export async function setSessionCookie(workspaceId: string): Promise<void> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const proto = headerStore.get("x-forwarded-proto") || "";
  const isHttps =
    proto === "https" || process.env.FORCE_SECURE_COOKIES === "true";
  const value = signSessionValue(workspaceId);
  cookieStore.set(SESSION_COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isHttps,
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
