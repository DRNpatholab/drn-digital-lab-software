import { NextResponse } from "next/server";
import { createSessionToken } from "@/lib/server/authSession";
import { getSupabaseAdmin } from "@/lib/server/supabaseAdmin";


export async function POST(req: Request) {
  try {
    const body = await req.json();
    const keepSignedIn = body?.keepSignedIn === true;
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const accessToken = typeof body?.accessToken === "string" ? body.accessToken : "";

    let userId = "";
    let accountId = "";
    let verifiedEmail = "";

    if (accessToken) {
      // Verify the bearer token with Supabase; never trust a role sent by the browser.
      const admin = getSupabaseAdmin();
      const { data, error } = await admin.auth.getUser(accessToken);
      const user = data?.user;
      const role = user?.app_metadata?.role;
      if (error || !user || role !== "super_admin") {
        return NextResponse.json({ success: false, error: "Master Admin verification failed." }, { status: 401 });
      }
      userId = user.id;
      accountId = user.id;
      verifiedEmail = user.email || "";
    } else {
      const expectedEmail = String(process.env.MASTER_ADMIN_EMAIL || "").trim().toLowerCase();
      const expectedPassword = String(process.env.MASTER_ADMIN_PASSWORD || "");
      if (!expectedEmail || !expectedPassword) {
        console.error("MASTER_ADMIN_EMAIL or MASTER_ADMIN_PASSWORD is not configured.");
        return NextResponse.json({ success: false, error: "Master Admin server credentials are not configured." }, { status: 500 });
      }
      // Let ordinary Lab/B2B logins continue through their existing flow.
      // Only claim this request when the submitted email matches the configured
      // Master Admin email. If it matches but the password is wrong, return a
      // specific code so the login page can show the real error.
      if (!email || email !== expectedEmail) {
        return NextResponse.json(
          { success: false, code: "NOT_MASTER_ADMIN", error: "Not the Master Admin account." },
          { status: 404 }
        );
      }
      if (!password || password !== expectedPassword) {
        return NextResponse.json(
          { success: false, code: "MASTER_ADMIN_INVALID", error: "Master Admin password is incorrect." },
          { status: 401 }
        );
      }
      userId = expectedEmail;
      accountId = expectedEmail;
      verifiedEmail = expectedEmail;
    }

    const maxAge = keepSignedIn ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const sessionToken = createSessionToken({
      userId,
      role: "super_admin",
      accountId,
      expiresAt: Date.now() + maxAge * 1000,
    });

    const response = NextResponse.json({ success: true, email: verifiedEmail });
    response.cookies.set("drn_session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge,
    });
    // Retain the legacy role cookie for existing client-side navigation only.
    response.cookies.set("drn_role", "super_admin", {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge,
    });
    return response;
  } catch (error) {
    console.error("Master Admin session creation failed:", error);
    return NextResponse.json({ success: false, error: "Unable to create Master Admin session." }, { status: 500 });
  }
}
