import { createHmac, timingSafeEqual } from "node:crypto";
import type { SessionPayload } from "@/models/session";

export const SESSION_COOKIE_NAME = "aspire-erp-session";
export const DEFAULT_SESSION_DURATION = 8 * 60 * 60;
export const REMEMBERED_SESSION_DURATION = 30 * 24 * 60 * 60;

export class AuthConfigurationError extends Error {}

function getSessionSecret() {
  const secret = process.env.ERP_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new AuthConfigurationError(
      "Configure an ERP_SESSION_SECRET with at least 32 characters.",
    );
  }

  return secret;
}

export function createSessionToken(email: string, durationSeconds: number) {
  const secret = getSessionSecret();
  const payload: SessionPayload = {
    email: email.trim().toLowerCase(),
    expiresAt: Math.floor(Date.now() / 1000) + durationSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function getSessionEmail(token: string | undefined) {
  if (!token) return null;

  try {
    const secret = getSessionSecret();
    const [encodedPayload, suppliedSignature, extra] = token.split(".");
    if (!encodedPayload || !suppliedSignature || extra !== undefined) return null;

    const expectedSignature = createHmac("sha256", secret).update(encodedPayload).digest();
    const actualSignature = Buffer.from(suppliedSignature, "base64url");
    if (actualSignature.length !== expectedSignature.length || !timingSafeEqual(actualSignature, expectedSignature)) {
      return null;
    }

    const payload: unknown = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object") return null;
    const session = payload as Partial<SessionPayload>;
    return typeof session.email === "string"
      && typeof session.expiresAt === "number"
      && session.expiresAt > Math.floor(Date.now() / 1000)
      ? session.email
      : null;
  } catch (error) {
    if (error instanceof AuthConfigurationError) throw error;
    return null;
  }
}

export function verifySessionToken(token: string | undefined) {
  return getSessionEmail(token) !== null;
}
