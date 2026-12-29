import "server-only";

import { cookies } from "next/headers";
import {
  createSessionToken,
  getSessionCookieName,
  type DrnSession,
} from "./authSession";

export async function setDrnSessionCookie(
  session: DrnSession,
  keepSignedIn: boolean
) {
  const cookieStore = await cookies();

  cookieStore.set(
    getSessionCookieName(),
    createSessionToken(session),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: keepSignedIn ? 30 * 24 * 60 * 60 : 12 * 60 * 60,
    }
  );
}

export async function clearDrnSessionCookie() {
  const cookieStore = await cookies();

  cookieStore.delete(getSessionCookieName());
}