import "server-only";

import { getDrnSession } from "./getSession";
import type { DrnRole, DrnSession } from "./authSession";

export async function requireRole(
  allowedRoles: DrnRole[]
): Promise<DrnSession | null> {
  const session = await getDrnSession();

  if (!session) return null;

  if (!allowedRoles.includes(session.role)) {
    return null;
  }

  return session;
}