import { NextResponse } from "next/server";
import { getDrnSession } from "@/lib/server/getSession";

export async function GET() {
  const session = await getDrnSession();

  if (!session) {
    return NextResponse.json({
      authenticated: false,
      session: null,
    });
  }

  return NextResponse.json({
    authenticated: true,
    session: {
      userId: session.userId,
      role: session.role,
      accountId: session.accountId,
      expiresAt: session.expiresAt,
    },
  });
}