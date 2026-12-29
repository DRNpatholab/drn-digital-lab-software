
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const loginId = String(body.username || "").trim();
    // Do not trim the password: spaces may be part of it.
    const password =
      typeof body.password === "string" ? body.password : "";

    if (!loginId || !password) {
      return NextResponse.json(
        { success: false, error: "Username and password are required." },
        { status: 400 }
      );
    }

    if (loginId.length > 254 || password.length > 256) {
      return NextResponse.json(
        { success: false, error: "Invalid login details." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();

    // First check the registered username.
    const { data: usernameLab, error: usernameError } = await admin
      .from("labs")
      .select("*")
      .eq("username", loginId)
      .eq("is_active", true)
      .maybeSingle();

    if (usernameError) {
      console.error("Lab username lookup failed:", usernameError);
      return NextResponse.json(
        { success: false, error: "Unable to verify login right now." },
        { status: 500 }
      );
    }

    let lab = usernameLab;

    // If no username matched, check the registered email.
    if (!lab) {
      const normalizedEmail = loginId.toLowerCase();

      const { data: emailLab, error: emailError } = await admin
        .from("labs")
        .select("*")
        .eq("email", normalizedEmail)
        .eq("is_active", true)
        .maybeSingle();

      if (emailError) {
        console.error("Lab email lookup failed:", emailError);
        return NextResponse.json(
          { success: false, error: "Unable to verify login right now." },
          { status: 500 }
        );
      }

      lab = emailLab;
    }

    // Verify the password after identifying the account.
    if (!lab || String(lab.password ?? "") !== password) {
      return NextResponse.json(
        { success: false, error: "Invalid username or password." },
        { status: 401 }
      );
    }

    // Never send the stored password to the browser.
    const { password: storedPassword, ...safeLab } = lab;

    return NextResponse.json({
      success: true,
      lab: safeLab,
    });
  } catch (error) {
    console.error("Lab login API failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to process login." },
      { status: 500 }
    );
  }
}
