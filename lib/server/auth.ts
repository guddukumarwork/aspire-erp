import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "aspire-erp-session";
export const DEFAULT_SESSION_DURATION = 8 * 60 * 60;
export const REMEMBERED_SESSION_DURATION = 30 * 24 * 60 * 60;

type SessionPayload = {
  email: string;
  expiresAt: number;
};

export class AuthConfigurationError extends Error {}

function getAuthConfiguration() {
  const email = process.env.ERP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ERP_ADMIN_PASSWORD;
  const secret = process.env.ERP_SESSION_SECRET;

  if (!email || !password || password.length < 12 || !secret || secret.length < 32) {
    throw new AuthConfigurationError(
      "Configure ERP_ADMIN_EMAIL, a 12-character-or-longer ERP_ADMIN_PASSWORD, and a 32-character-or-longer ERP_SESSION_SECRET.",
    );
  }

  return { email, password, secret };
}

function matchesSecret(left: string, right: string) {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

export function verifyAdminCredentials(email: string, password: string) {
  const configuration = getAuthConfiguration();
  return matchesSecret(email.trim().toLowerCase(), configuration.email)
    && matchesSecret(password, configuration.password);
}

export function createSessionToken(email: string, durationSeconds: number) {
  const { secret } = getAuthConfiguration();
  const payload: SessionPayload = {
    email: email.trim().toLowerCase(),
    expiresAt: Math.floor(Date.now() / 1000) + durationSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string | undefined) {
  if (!token) return false;

  try {
    const { secret, email } = getAuthConfiguration();
    const [encodedPayload, suppliedSignature, extra] = token.split(".");
    if (!encodedPayload || !suppliedSignature || extra !== undefined) return false;

    const expectedSignature = createHmac("sha256", secret).update(encodedPayload).digest();
    const actualSignature = Buffer.from(suppliedSignature, "base64url");
    if (actualSignature.length !== expectedSignature.length || !timingSafeEqual(actualSignature, expectedSignature)) {
      return false;
    }

    const payload: unknown = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object") return false;
    const session = payload as Partial<SessionPayload>;
    return session.email === email
      && typeof session.expiresAt === "number"
      && session.expiresAt > Math.floor(Date.now() / 1000);
  } catch (error) {
    if (error instanceof AuthConfigurationError) throw error;
    return false;
  }
}
