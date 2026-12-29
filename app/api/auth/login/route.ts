
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const username = String(body.username || "").trim();
    const password = String(body.password || "").trim();

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: "Username and password are required." },
        { status: 400 }
      );
    }

    if (username.length > 254 || password.length > 256) {
      return NextResponse.json(
        { success: false, error: "Invalid login details." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();

    const { data: lab, error } = await admin
      .from("labs")
      .select("*")
      .eq("username", username)
      .eq("password", password)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      console.error("Lab login database error:", error);
      return NextResponse.json(
        { success: false, error: "Unable to verify login right now." },
        { status: 500 }
      );
    }

    if (!lab) {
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
