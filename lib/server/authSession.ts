
import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export type DrnRole = "super_admin" | "lab" | "b2b";

export interface DrnSession {
  userId: string;
  role: DrnRole;
  accountId: string;
  expiresAt: number;
}

const COOKIE_NAME = "drn_session";

function getSecret(): string {
  const secret = process.env.DRN_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("DRN_SESSION_SECRET must contain at least 32 characters.");
  }

  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getSecret())
    .update(value)
    .digest("base64url");
}

export function createSessionToken(
  session: DrnSession
): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(
  token: string
): DrnSession | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [payload, signature] = parts;
    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);

    if (
      expected.length !== received.length ||
      !timingSafeEqual(expected, received)
    ) {
      return null;
    }

    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as DrnSession;

    if (
      !session.userId ||
      !session.accountId ||
      !["super_admin", "lab", "b2b"].includes(session.role) ||
      !Number.isFinite(session.expiresAt) ||
      session.expiresAt <= Date.now()
    ) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

export function getSessionCookieName(): string {
  return COOKIE_NAME;
}
