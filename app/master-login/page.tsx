"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  dispatchAccountOtp,
  maskContactTarget,
  verifyAccountOtp,
} from "@/lib/LabPlanGuard";

const OWNER_ADMIN_EMAIL = (
  process.env.NEXT_PUBLIC_MASTER_ADMIN_EMAIL || "rajendrad181996@gmail.com"
).trim();
const OWNER_ADMIN_EMAILS = Array.from(
  new Set([
    OWNER_ADMIN_EMAIL.toLowerCase(),
    "rajendrad181996@gmail.com",
    "rajendrad1896@gmail.com",
  ])
);
const OWNER_ADMIN_PASSWORD = (
  process.env.NEXT_PUBLIC_MASTER_ADMIN_PASSWORD || ""
).trim();
const OWNER_ADMIN_MOBILE = (
  process.env.NEXT_PUBLIC_MASTER_ADMIN_MOBILE || "9845980908"
).trim();

export default function MasterAdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  // Forgot Password via Registered Mobile / Gmail OTP
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotChannel, setForgotChannel] = useState<"mobile" | "email">(
    "email"
  );
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotOtpInput, setForgotOtpInput] = useState("");
  const [forgotOtpVerified, setForgotOtpVerified] = useState(false);
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [confirmAdminPassword, setConfirmAdminPassword] = useState("");

  const completeAdminLogin = () => {
    document.cookie = `drn_role=super_admin; path=/; max-age=86400; SameSite=Lax`;
    if (typeof window !== "undefined") {
      sessionStorage.setItem("drn_master_admin_auth", "1");
      window.location.assign("/admin");
    } else {
      router.replace("/admin");
    }
  };

  const handleAdminSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    try {
      const localOverridePass =
        typeof window !== "undefined"
          ? localStorage.getItem("drn_master_admin_override_pass") || ""
          : "";

      const isEnvOwnerMatch =
        OWNER_ADMIN_EMAILS.includes(cleanEmail) &&
        ((OWNER_ADMIN_PASSWORD.length > 0 &&
          cleanPassword === OWNER_ADMIN_PASSWORD) ||
          (localOverridePass.length > 0 &&
            cleanPassword === localOverridePass));

      if (isEnvOwnerMatch) {
        completeAdminLogin();
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });

      if (error || !data?.user) {
        setErrorMsg(
          error?.message ||
            "Invalid email or password. Check Supabase Auth or use forgot password click below."
        );
        setLoading(false);
        return;
      }

      const role =
        data.user?.app_metadata?.role || data.user?.user_metadata?.role;

      if (
        role !== "super_admin" &&
        !OWNER_ADMIN_EMAILS.includes(cleanEmail)
      ) {
        await supabase.auth.signOut();
        setErrorMsg(
          "Logged in to Supabase, but this account lacks super_admin role. Set role=super_admin in Supabase user metadata or use an authorized owner email."
        );
        setLoading(false);
        return;
      }

      const { data: factorsData } = await supabase.auth.mfa.listFactors();
      const verifiedTotp = factorsData?.totp?.find(
        (f) => f.status === "verified"
      );

      if (verifiedTotp) {
        setMfaFactorId(verifiedTotp.id);
        setLoading(false);
        return;
      }

      completeAdminLogin();
    } catch (err: any) {
      setErrorMsg(err?.message || "Master login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId || totpCode.trim().length !== 6) {
      setErrorMsg("Enter the 6-digit code from your Authenticator app.");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    try {
      const { data: challengeData, error: challengeErr } =
        await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (challengeErr) throw challengeErr;

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challengeData.id,
        code: totpCode.trim(),
      });
      if (verifyErr) throw verifyErr;

      completeAdminLogin();
    } catch (err: any) {
      setErrorMsg(err?.message || "Invalid 6-digit Authenticator code.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendAdminForgotOtp = async (channel: "mobile" | "email") => {
    setForgotChannel(channel);
    setErrorMsg("");
    setInfoMsg("");
    const dest =
      channel === "mobile" ? OWNER_ADMIN_MOBILE : OWNER_ADMIN_EMAIL;
    if (!dest) {
      setErrorMsg(
        `No registered ${
          channel === "mobile" ? "mobile number" : "Gmail"
        } configured for Master Admin.`
      );
      return;
    }
    try {
      const sent = await dispatchAccountOtp({
        accountKey: "master_admin",
        channel,
        destination: dest,
        purpose: "MASTER_ADMIN_FORGOT_PASSWORD",
      });
      setForgotOtpSent(true);
      setInfoMsg(sent.infoText);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to send OTP. Please try again.");
    }
  };

  const handleVerifyAdminForgotOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyAccountOtp("master_admin", forgotOtpInput)) {
      setErrorMsg("Invalid or expired OTP. Please try again.");
      return;
    }
    setErrorMsg("");
    setForgotOtpVerified(true);
    setInfoMsg("OTP verified! Enter your new Master Admin password below.");
  };

  const handleResetAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminPassword.trim().length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }
    if (newAdminPassword.trim() !== confirmAdminPassword.trim()) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const nextPass = newAdminPassword.trim();
      if (typeof window !== "undefined") {
        localStorage.setItem("drn_master_admin_override_pass", nextPass);
      }
      try {
        const { error: authUpdErr } = await supabase.auth.updateUser({
          password: nextPass,
        });
        if (authUpdErr) {
          console.warn(
            "Supabase auth password update skipped:",
            authUpdErr.message
          );
        }
      } catch {
        // Handled via local override if not signed into Supabase session
      }
      setForgotMode(false);
      setForgotOtpVerified(false);
      setForgotOtpSent(false);
      setForgotOtpInput("");
      setNewAdminPassword("");
      setConfirmAdminPassword("");
      setEmail(OWNER_ADMIN_EMAIL);
      setPassword("");
      setInfoMsg("Master Admin password updated! Sign in now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black px-4">
      <div className="w-full max-w-md rounded-2xl border border-sky-500/40 bg-slate-950 p-7 shadow-2xl">
        <div className="text-center mb-6">
          <span className="inline-block rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-sky-400">
            Private Owner Access
          </span>
          <h1
            className="mt-3 text-2xl font-black uppercase tracking-wide"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #ffffff 20%, #7dd3fc 65%, #0284c7 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            DRN MASTER CONTROL
          </h1>
        </div>

        {infoMsg && (
          <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
            {infoMsg}
          </div>
        )}

        {forgotMode ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 className="text-sm font-black uppercase text-sky-400">
                Master Admin — Forgot Password OTP
              </h2>
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                className="text-xs font-bold text-slate-400 hover:text-white"
              >
                ← Back
              </button>
            </div>

            {!forgotOtpVerified ? (
              <>
                <p className="text-xs text-slate-300">
                  Receive OTP on your registered Mobile or Gmail:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendAdminForgotOtp("mobile")}
                    className={`rounded-xl py-2.5 text-xs font-bold border ${
                      forgotChannel === "mobile"
                        ? "bg-sky-600 border-sky-400 text-white"
                        : "bg-slate-900 border-slate-700 text-slate-300"
                    }`}
                  >
                    Mobile OTP ({maskContactTarget("mobile", OWNER_ADMIN_MOBILE)})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendAdminForgotOtp("email")}
                    className={`rounded-xl py-2.5 text-xs font-bold border ${
                      forgotChannel === "email"
                        ? "bg-sky-600 border-sky-400 text-white"
                        : "bg-slate-900 border-slate-700 text-slate-300"
                    }`}
                  >
                    Gmail OTP ({maskContactTarget("email", OWNER_ADMIN_EMAIL)})
                  </button>
                </div>

                <form
                  onSubmit={handleVerifyAdminForgotOtp}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={forgotOtpInput}
                    onChange={(e) =>
                      setForgotOtpInput(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder={
                      forgotOtpSent
                        ? "Enter 6-digit OTP"
                        : "Select Mobile or Gmail OTP above"
                    }
                    className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-center text-lg font-bold tracking-widest text-white"
                  />
                  {errorMsg && (
                    <div className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-300">
                      {errorMsg}
                    </div>
                  )}
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-emerald-600 py-3 text-xs font-bold uppercase text-white hover:bg-emerald-500"
                  >
                    Verify OTP
                  </button>
                </form>
              </>
            ) : (
              <form onSubmit={handleResetAdminPassword} className="space-y-3">
                <input
                  type="password"
                  required
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="New Master Password"
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  value={confirmAdminPassword}
                  onChange={(e) => setConfirmAdminPassword(e.target.value)}
                  placeholder="Confirm New Password"
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white"
                />
                {errorMsg && (
                  <div className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-300">
                    {errorMsg}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-sky-600 py-3 text-xs font-bold uppercase text-white hover:bg-sky-500"
                >
                  Save New Master Password
                </button>
              </form>
            )}
          </div>
        ) : !mfaFactorId ? (
          <form onSubmit={handleAdminSignIn} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Master Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@drndigitallab.in"
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Master Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
              <div className="mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setForgotOtpSent(false);
                    setForgotOtpVerified(false);
                    setErrorMsg("");
                    setInfoMsg("");
                  }}
                  className="text-[11px] text-sky-400 hover:text-sky-300 underline"
                >
                  forgot password click
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-lg hover:from-sky-400 hover:to-blue-500 disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Continue to Admin"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify2FA} className="space-y-4">
            <p className="text-xs text-slate-300 text-center">
              Enter the 6-digit code from your Authenticator app.
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="w-full rounded-xl border border-sky-500/50 bg-slate-900 px-4 py-3 text-center text-2xl font-bold tracking-[0.4em] text-white focus:outline-none"
            />
            {errorMsg && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-300">
                {errorMsg}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-sky-600 py-3 text-sm font-bold uppercase tracking-wider text-white"
            >
              {loading ? "Checking Code..." : "Verify & Enter Master Admin"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}