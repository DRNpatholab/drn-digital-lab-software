
import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/server/supabaseAdmin";

const ALLOWED_PURPOSES = [
  "LOGIN",
  "FORGOT_PASSWORD",
  "DEVICE_VERIFY",
  "DEVICE_LIMIT_OVERRIDE",
  "NEW_DEVICE_LOGIN",
  "DEVICE_LOGIN_OTP",
  "MASTER_ADMIN_FORGOT_PASSWORD",
];

const MAX_ATTEMPTS = 5;

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const email = String(body.email || "").trim().toLowerCase();
    const purpose = String(body.purpose || "").trim().toUpperCase();
    const code = String(body.code || "").trim();

    // Validate input
    if (
      !email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\d{6}$/.test(code)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Enter a valid email and 6-digit OTP.",
        },
        { status: 400 }
      );
    }

    if (!ALLOWED_PURPOSES.includes(purpose)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid OTP purpose.",
        },
        { status: 400 }
      );
    }

    // Validate server secret
    const secret = process.env.DRN_SESSION_SECRET;

    if (!secret || secret.length < 32) {
      throw new Error("OTP security secret is not configured.");
    }

    const admin = getSupabaseAdmin();

    // Fetch latest unused OTP
    const { data: records, error } = await admin
      .from("otp_verifications")
      .select("id, otp_hash, expires_at, attempts, verified")
      .eq("email", email)
      .eq("purpose", purpose)
      .eq("verified", false)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) throw error;

    const record = records?.[0];

    if (!record) {
      return NextResponse.json(
        {
          success: false,
          error: "OTP not found or already used. Please request a new OTP.",
        },
        { status: 400 }
      );
    }

    // Check expiry
    const expiryTime = new Date(record.expires_at).getTime();

    if (!Number.isFinite(expiryTime) || expiryTime <= Date.now()) {
      return NextResponse.json(
        {
          success: false,
          error: "OTP expired. Please request a new OTP.",
        },
        { status: 400 }
      );
    }

    // Check attempt limit
    const attempts = Number(record.attempts || 0);

    if (attempts >= MAX_ATTEMPTS) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many incorrect attempts. Request a new OTP.",
        },
        { status: 429 }
      );
    }

    // Validate stored hash format
    const storedHash = String(record.otp_hash || "");

    if (!/^[a-f0-9]{64}$/i.test(storedHash)) {
      throw new Error("Invalid stored OTP hash.");
    }

    // Hash submitted OTP
    const submittedHash = createHash("sha256")
      .update(`${code}:${secret}`)
      .digest("hex");

    const expected = Buffer.from(storedHash, "hex");
    const received = Buffer.from(submittedHash, "hex");

    const matches =
      expected.length === received.length &&
      timingSafeEqual(expected, received);

    // Incorrect OTP
    if (!matches) {
      const { error: attemptError } = await admin
        .from("otp_verifications")
        .update({
          attempts: attempts + 1,
        })
        .eq("id", record.id)
        .eq("verified", false);

      if (attemptError) throw attemptError;

      return NextResponse.json(
        {
          success: false,
          error:
            attempts + 1 >= MAX_ATTEMPTS
              ? "Too many incorrect attempts. Request a new OTP."
              : "Incorrect OTP. Please try again.",
        },
        {
          status: attempts + 1 >= MAX_ATTEMPTS ? 429 : 400,
        }
      );
    }

    // Mark OTP as used.
    // The verified=false condition prevents a second successful
    // request from consuming the same OTP.
    const { data: updated, error: updateError } = await admin
      .from("otp_verifications")
      .update({
        verified: true,
      })
      .eq("id", record.id)
      .eq("verified", false)
      .select("id");

    if (updateError) throw updateError;

    // No updated row means another request already used this OTP.
    if (!updated || updated.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "OTP has already been used. Request a new OTP.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "OTP verified successfully.",
    });
  } catch (error) {
    console.error("OTP verification failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "OTP verification failed. Please try again.",
      },
      { status: 500 }
    );
  }
}
