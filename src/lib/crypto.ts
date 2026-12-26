import crypto from "crypto";

const GLOBAL_SECRET_KEY = "__wavepulse_session_secret__";

function getSecret(): Buffer {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash("sha256").update(envSecret).digest();
  }
  const g = globalThis as unknown as Record<string, string | undefined>;
  if (!g[GLOBAL_SECRET_KEY]) {
    // Stable deterministic fallback derived from workspace path for local dev restarts
    g[GLOBAL_SECRET_KEY] = "wavepulse-local-dev-secret-change-in-production-v1";
  }
  return crypto.createHash("sha256").update(g[GLOBAL_SECRET_KEY] as string).digest();
}

export function encryptToken(plaintext: string): string {
  if (!plaintext) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getSecret(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptToken(ciphertext: string): string {
  if (!ciphertext) return "";
  const parts = ciphertext.split(".");
  if (parts.length !== 3) return "";
  try {
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const encrypted = Buffer.from(parts[2], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getSecret(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export function signSessionValue(workspaceId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ wid: workspaceId, iat: Date.now() }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionValue(cookieValue?: string): string | null {
  if (!cookieValue) return null;
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      wid?: string;
    };
    return parsed.wid || null;
  } catch {
    return null;
  }
}
