import "server-only";

import { cookies } from "next/headers";
import {
  getSessionCookieName,
  verifySessionToken,
  type DrnSession,
} from "./authSession";

export async function getDrnSession(): Promise<DrnSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(getSessionCookieName())?.value;

    if (!token) return null;

    return verifySessionToken(token);
  } catch {
    return null;
  }
}