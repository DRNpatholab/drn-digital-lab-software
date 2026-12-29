import { NextResponse } from "next/server";
import { clearDrnSessionCookie } from "@/lib/server/sessionCookie";

export async function POST() {
  await clearDrnSessionCookie();

  return NextResponse.json({
    success: true,
    message: "Logged out successfully.",
  });
}