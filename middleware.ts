import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const role = request.cookies.get("drn_role")?.value;

  if (pathname.startsWith("/admin") && role !== "super_admin") {
    return NextResponse.redirect(new URL("/master-login", request.url));
  }

  if (pathname.startsWith("/lab") && role !== "lab" && role !== "super_admin") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (
    pathname.startsWith("/b2b") &&
    role !== "b2b" &&
    role !== "lab" &&
    role !== "super_admin"
  ) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/lab/:path*", "/b2b/:path*"],
};