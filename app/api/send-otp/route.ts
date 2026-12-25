import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export async function POST(req: Request) {
  try {
    const { email, otp } = await req.json();

    if (!email || !otp) {
      return NextResponse.json(
        { error: 'Email and OTP are required' },
        { status: 400 }
      );
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"DRN Digital Lab" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Your Login Verification OTP - DRN Digital Lab',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #0f172a; margin-top: 0;">DRN Digital Lab</h2>
          <p style="color: #334155;">A new device login was detected. Use the 6-digit verification code below to complete your login:</p>
          <div style="background: #f1f5f9; padding: 16px; text-align: center; border-radius: 6px; margin: 20px 0;">
            <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #059669;">${otp}</span>
          </div>
          <p style="color: #64748b; font-size: 13px;">If you did not try to log in, please ignore this email.</p>
        </div>
      `,
    });

    return NextResponse.json({ success: true, message: 'OTP sent to email' });
  } catch (error) {
    console.error('Email OTP Error:', error);
    return NextResponse.json(
      { error: 'Failed to send email OTP' },
      { status: 500 }
    );
  }
}