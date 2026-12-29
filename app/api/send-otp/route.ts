
import { NextResponse } from "next/server";
import { randomInt, createHash } from "node:crypto";
import nodemailer from "nodemailer";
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

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const email = String(body.email || "").trim().toLowerCase();
    const purpose = String(body.purpose || "").trim().toUpperCase();

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (!ALLOWED_PURPOSES.includes(purpose)) {
      return NextResponse.json(
        { error: "Invalid OTP purpose." },
        { status: 400 }
      );
    }

    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    const sessionSecret = process.env.DRN_SESSION_SECRET;

    if (!emailUser || !emailPass) {
      throw new Error("Gmail email settings are missing.");
    }

    if (!sessionSecret || sessionSecret.length < 32) {
      throw new Error("DRN_SESSION_SECRET is not configured correctly.");
    }

    const admin = getSupabaseAdmin();

    const since = new Date(
      Date.now() - 15 * 60 * 1000
    ).toISOString();

    const { data: recent, error: countError } = await admin
      .from("otp_verifications")
      .select("id, created_at")
      .eq("email", email)
      .eq("purpose", purpose)
      .gte("created_at", since);

    if (countError) throw countError;

    const recentRequests = (recent || []) as Array<{
      id: string;
      created_at: string;
    }>;

    if (recentRequests.length >= 5) {
      return NextResponse.json(
        { error: "Too many OTP requests. Try again later." },
        { status: 429 }
      );
    }

    const latest = recentRequests.sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )[0];

    if (
      latest &&
      Date.now() - new Date(latest.created_at).getTime() < 60 * 1000
    ) {
      return NextResponse.json(
        {
          error:
            "Please wait 60 seconds before requesting another OTP.",
        },
        { status: 429 }
      );
    }

    const otp = String(randomInt(100000, 1000000));

    const otpHash = createHash("sha256")
      .update(`${otp}:${sessionSecret}`)
      .digest("hex");

    const { data: saved, error: saveError } = await admin
      .from("otp_verifications")
      .insert({
        email,
        otp_hash: otpHash,
        purpose,
        expires_at: new Date(
          Date.now() + 2 * 60 * 1000
        ).toISOString(),
        attempts: 0,
        verified: false,
      })
      .select("id")
      .single();

    if (saveError || !saved) {
      throw saveError || new Error("Could not save OTP.");
    }

    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: emailUser,
          pass: emailPass,
        },
      });

      await transporter.sendMail({
        from: `"DRN Digital Lab" <${emailUser}>`,
        to: email,
        subject: "Your Verification OTP - DRN Digital Lab",
        text:
          `Your DRN Digital Lab verification OTP is ${otp}. ` +
          "It expires in 2 minutes. Do not share this code with anyone.",
      });
    } catch (emailError) {
      await admin
        .from("otp_verifications")
        .delete()
        .eq("id", saved.id);

      throw emailError;
    }

    return NextResponse.json({
      success: true,
      message: "OTP sent to your registered email.",
    });
  } catch (error) {
    console.error("OTP sending failed:", error);

    return NextResponse.json(
      {
        error: "Failed to send OTP. Please try again later.",
      },
      { status: 500 }
    );
  }
}
