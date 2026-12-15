"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  DeviceSessionEntry,
  dispatchAccountOtp,
  getCurrentDeviceInfo,
  getPlanDeviceLimits,
  getStoredAccountDevices,
  maskContactTarget,
  normalizeLabMonthlyUsage,
  saveStoredAccountDevices,
  verifyAccountOtp,
} from "@/lib/LabPlanGuard";

type SplashStage = "black_in" | "reveal" | "black_out" | "login";

interface PendingLoginContext {
  role: "lab" | "b2b";
  accountKey: string;
  record: any;
  plan?: string;
  mobile?: string;
  email?: string;
  currentDevices: DeviceSessionEntry[];
  deviceInfo: {
    device_id: string;
    device_type: "pc" | "mobile";
    device_label: string;
  };
  requiresDeviceRemoval: boolean;
}

export default function HomeLoginPage() {
  const router = useRouter();
  const [stage, setStage] = useState<SplashStage>("black_in");
  const [visibleWords, setVisibleWords] = useState<number>(0);

  const [roleTab, setRoleTab] = useState<"lab" | "b2b">("lab");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  // Device OTP & Active Device Removal state
  const [pendingDeviceLogin, setPendingDeviceLogin] =
    useState<PendingLoginContext | null>(null);
  const [deviceOtpChannel, setDeviceOtpChannel] = useState<"mobile" | "email">(
    "mobile"
  );
  const [deviceOtpSent, setDeviceOtpSent] = useState(false);
  const [deviceOtpInput, setDeviceOtpInput] = useState("");
  const [deviceOtpVerified, setDeviceOtpVerified] = useState(false);
  const [removableDevices, setRemovableDevices] = useState<
    DeviceSessionEntry[]
  >([]);

  // Forgot Password via OTP state
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotUsername, setForgotUsername] = useState("");
  const [forgotAccount, setForgotAccount] = useState<{
    role: "lab" | "b2b";
    accountKey: string;
    record: any;
    mobile: string;
    email: string;
  } | null>(null);
  const [forgotChannel, setForgotChannel] = useState<"mobile" | "email">(
    "mobile"
  );
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotOtpCode, setForgotOtpCode] = useState("");
  const [forgotOtpVerified, setForgotOtpVerified] = useState(false);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    timers.push(
      setTimeout(() => {
        setStage("reveal");
        setVisibleWords(1);
      }, 500)
    );
    timers.push(setTimeout(() => setVisibleWords(2), 850));
    timers.push(setTimeout(() => setVisibleWords(3), 1150));
    timers.push(setTimeout(() => setVisibleWords(4), 1450));
    timers.push(setTimeout(() => setVisibleWords(5), 1750));
    timers.push(setTimeout(() => setVisibleWords(6), 2100));

    timers.push(
      setTimeout(() => {
        setStage("black_out");
      }, 3400)
    );

    timers.push(
      setTimeout(() => {
        setStage("login");
      }, 4000)
    );

    return () => timers.forEach(clearTimeout);
  }, []);

  const finalizeSessionAfterDeviceCheck = async (
    ctx: PendingLoginContext,
    nextDevicesList: DeviceSessionEntry[]
  ) => {
    const nowIso = new Date().toISOString();
    const existingIdx = nextDevicesList.findIndex(
      (d) => d.device_id === ctx.deviceInfo.device_id
    );
    const updatedDevices: DeviceSessionEntry[] =
      existingIdx >= 0
        ? nextDevicesList.map((d, idx) =>
            idx === existingIdx
              ? {
                  ...d,
                  device_type: ctx.deviceInfo.device_type,
                  device_label: ctx.deviceInfo.device_label,
                  last_active_at: nowIso,
                }
              : d
          )
        : [
            ...nextDevicesList,
            {
              device_id: ctx.deviceInfo.device_id,
              device_type: ctx.deviceInfo.device_type,
              device_label: ctx.deviceInfo.device_label,
              logged_in_at: nowIso,
              last_active_at: nowIso,
            },
          ];

    saveStoredAccountDevices(ctx.accountKey, updatedDevices);

    if (ctx.role === "lab") {
      const normalizedLab = normalizeLabMonthlyUsage({
        ...ctx.record,
        active_devices: updatedDevices,
      });
      localStorage.setItem("drn_active_lab", JSON.stringify(normalizedLab));
      sessionStorage.setItem("drn_lab_session_active", "1");
      document.cookie = `drn_role=lab; path=/; max-age=86400; SameSite=Lax`;
      if (normalizedLab.id && !String(normalizedLab.id).startsWith("LAB-")) {
        try {
          await supabase
            .from("labs")
            .update({ active_devices: updatedDevices })
            .eq("id", normalizedLab.id);
        } catch {
          // Ignore if column not yet created
        }
      }
      router.push("/lab");
    } else {
      const updatedB2B = { ...ctx.record, active_devices: updatedDevices };
      localStorage.setItem("drn_active_b2b", JSON.stringify(updatedB2B));
      sessionStorage.setItem(
        "drn_active_b2b_partner",
        JSON.stringify(updatedB2B)
      );
      document.cookie = `drn_role=b2b; path=/; max-age=86400; SameSite=Lax`;
      router.push("/b2b");
    }
  };

  const evaluateDeviceAccess = async (params: {
    role: "lab" | "b2b";
    accountKey: string;
    record: any;
    plan?: string;
    mobile?: string;
    email?: string;
  }) => {
    const devInfo = getCurrentDeviceInfo();
    const storedDevices = getStoredAccountDevices(params.accountKey);
    const recordDevices: DeviceSessionEntry[] = Array.isArray(
      params.record?.active_devices
    )
      ? params.record.active_devices
      : [];

    const combinedDevices: DeviceSessionEntry[] = [...storedDevices];
    for (const rd of recordDevices) {
      if (!combinedDevices.some((cd) => cd.device_id === rd.device_id)) {
        combinedDevices.push(rd);
      }
    }

    const isKnownDevice = combinedDevices.some(
      (d) => d.device_id === devInfo.device_id
    );

    const effectivePlanStr = String(
      params.plan || params.record?.plan || params.record?.plan_tier || ""
    );
    const limits = getPlanDeviceLimits(effectivePlanStr);
    const sameTypeCount = combinedDevices.filter(
      (d) =>
        d.device_type === devInfo.device_type &&
        d.device_id !== devInfo.device_id
    ).length;
    const allowedForType =
      devInfo.device_type === "pc" ? limits.maxPc : limits.maxMobile;
    const limitExceeded = !isKnownDevice && sameTypeCount >= allowedForType;

    if (isKnownDevice && !limitExceeded) {
      await finalizeSessionAfterDeviceCheck(
        {
          ...params,
          plan: effectivePlanStr,
          currentDevices: combinedDevices,
          deviceInfo: devInfo,
          requiresDeviceRemoval: false,
        },
        combinedDevices
      );
      return;
    }

    const cleanMobile = String(params.mobile || "").trim();
    const cleanEmail = String(params.email || "").trim();
    const defaultChannel: "mobile" | "email" = cleanMobile
      ? "mobile"
      : "email";
    const defaultDest =
      defaultChannel === "mobile" ? cleanMobile : cleanEmail;

    const ctx: PendingLoginContext = {
      ...params,
      plan: effectivePlanStr,
      mobile: cleanMobile,
      email: cleanEmail,
      currentDevices: combinedDevices,
      deviceInfo: devInfo,
      requiresDeviceRemoval: limitExceeded,
    };

    setPendingDeviceLogin(ctx);
    setDeviceOtpChannel(defaultChannel);
    setDeviceOtpInput("");
    setDeviceOtpVerified(false);
    setRemovableDevices(combinedDevices);

    if (defaultDest) {
      const sent = await dispatchAccountOtp({
        accountKey: params.accountKey,
        channel: defaultChannel,
        destination: defaultDest,
        purpose: limitExceeded ? "DEVICE_LIMIT_OVERRIDE" : "NEW_DEVICE_LOGIN",
      });
      setDeviceOtpSent(true);
      setInfoMsg(
        limitExceeded
          ? `${
              effectivePlanStr.toLowerCase().includes("pro")
                ? "Pro Lab allows max 3 computers and 2 mobiles."
                : "Simple Lab allows max 1 computer and 1 mobile."
            } ${sent.infoText} Verify OTP and remove a logged-in device below to continue.`
          : `New device detected (${devInfo.device_label}). ${sent.infoText} Verify OTP to complete login.`
      );
    } else {
      setDeviceOtpSent(false);
      setInfoMsg(
        limitExceeded
          ? "Device limit reached. Select an OTP channel above or contact admin to update registered contact details."
          : `New device detected (${devInfo.device_label}). Select Mobile or Gmail OTP above.`
      );
    }
  };

  const handleSendDeviceOtp = async (channel: "mobile" | "email") => {
    if (!pendingDeviceLogin) return;
    setDeviceOtpChannel(channel);
    const dest =
      channel === "mobile"
        ? pendingDeviceLogin.mobile || ""
        : pendingDeviceLogin.email || "";
    if (!dest.trim()) {
      setErrorMsg(
        `No registered ${
          channel === "mobile" ? "mobile number" : "email (Gmail)"
        } found for this account. Try the other option.`
      );
      return;
    }
    setErrorMsg("");
    const sent = await dispatchAccountOtp({
      accountKey: pendingDeviceLogin.accountKey,
      channel,
      destination: dest,
      purpose: "DEVICE_LOGIN_OTP",
    });
    setDeviceOtpSent(true);
    setInfoMsg(`${sent.infoText} (Demo OTP: ${sent.code})`);
  };

  const handleVerifyDeviceOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDeviceLogin) return;
    if (!verifyAccountOtp(pendingDeviceLogin.accountKey, deviceOtpInput)) {
      setErrorMsg("Invalid or expired OTP. Please check and try again.");
      return;
    }
    setErrorMsg("");
    setDeviceOtpVerified(true);

    if (!pendingDeviceLogin.requiresDeviceRemoval) {
      await finalizeSessionAfterDeviceCheck(
        pendingDeviceLogin,
        pendingDeviceLogin.currentDevices
      );
    } else {
      setInfoMsg(
        "OTP verified! Click Remove on one of the already logged-in devices below to sign in on this device."
      );
    }
  };

  const handleRemoveDeviceAndLogin = async (targetDeviceId: string) => {
    if (!pendingDeviceLogin) return;
    if (!deviceOtpVerified) {
      setErrorMsg("Please verify the OTP first before removing a device.");
      return;
    }
    const remaining = removableDevices.filter(
      (d) => d.device_id !== targetDeviceId
    );
    setRemovableDevices(remaining);
    await finalizeSessionAfterDeviceCheck(pendingDeviceLogin, remaining);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMsg("Please enter your username and password.");
      return;
    }

    setLoading(true);
    try {
      if (cleanUser.includes("@")) {
        const { data: authData, error: authErr } =
          await supabase.auth.signInWithPassword({
            email: cleanUser,
            password: cleanPass,
          });

        if (!authErr && authData?.user) {
          const metaRole =
            authData.user.app_metadata?.role ||
            authData.user.user_metadata?.role;

          if (metaRole === "super_admin") {
            document.cookie = `drn_role=super_admin; path=/; max-age=86400; SameSite=Lax`;
            router.push("/admin");
            return;
          }
          if (metaRole === "b2b") {
            const payload = { email: cleanUser, id: authData.user.id };
            await evaluateDeviceAccess({
              role: "b2b",
              accountKey: `b2b:${cleanUser.toLowerCase()}`,
              record: payload,
              plan: "pro",
              email: cleanUser,
            });
            return;
          }
          const payload = { email: cleanUser, id: authData.user.id };
          await evaluateDeviceAccess({
            role: "lab",
            accountKey: `lab:${cleanUser.toLowerCase()}`,
            record: payload,
            plan: "starter",
            email: cleanUser,
          });
          return;
        }
      }

      if (roleTab === "lab") {
        let matchedLab: any = null;
        const { data: labRows } = await supabase
          .from("labs")
          .select("*")
          .eq("username", cleanUser)
          .eq("password", cleanPass)
          .limit(1);

        if (labRows && labRows.length > 0) {
          matchedLab = labRows[0];
        } else {
          const cachedLabs = JSON.parse(
            localStorage.getItem("drn_saas_labs") || "[]"
          );
          matchedLab = cachedLabs.find(
            (l: any) =>
              l.username?.toLowerCase() === cleanUser.toLowerCase() &&
              l.password === cleanPass
          );
        }

        if (matchedLab) {
          const normalized = normalizeLabMonthlyUsage(matchedLab);
          const effectivePlan =
            normalized.plan === "pro" || normalized.plan_tier === "pro"
              ? "pro"
              : "starter";
          await evaluateDeviceAccess({
            role: "lab",
            accountKey: `lab:${(
              normalized.username || cleanUser
            ).toLowerCase()}`,
            record: normalized,
            plan: effectivePlan,
            mobile: normalized.phone || normalized.mobile || "",
            email: normalized.email || normalized.gmail || "",
          });
          return;
        }
      }

      if (roleTab === "b2b") {
        let dbMatch: any = null;
        try {
          const { data: allB2BRows } = await supabase
            .from("b2b_partners")
            .select("*");

          dbMatch = (allB2BRows || []).find((b: any) => {
            const u = (b.b2b_username || b.username || "")
              .trim()
              .toLowerCase();
            const p = (b.b2b_password || b.password || "").trim();
            return u === cleanUser.toLowerCase() && p === cleanPass;
          });
        } catch {
          dbMatch = null;
        }

        const cachedB2B = JSON.parse(
          localStorage.getItem("drn_b2b_partners") || "[]"
        );
        const localMatch = cachedB2B.find((b: any) => {
          const u = (b.b2b_username || b.username || "").trim().toLowerCase();
          const p = (b.b2b_password || b.password || "").trim();
          return u === cleanUser.toLowerCase() && p === cleanPass;
        });

        const matchedB2B = dbMatch || localMatch;
        if (matchedB2B) {
          await evaluateDeviceAccess({
            role: "b2b",
            accountKey: `b2b:${(
              matchedB2B.b2b_username ||
              matchedB2B.username ||
              cleanUser
            ).toLowerCase()}`,
            record: matchedB2B,
            plan: "pro",
            mobile: matchedB2B.phone || matchedB2B.mobile || "",
            email: matchedB2B.email || matchedB2B.gmail || "",
          });
          return;
        }
      }

      setErrorMsg("Invalid username or password. Please check and try again.");
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to sign in right now.");
    } finally {
      setLoading(false);
    }
  };

  const handleFindForgotAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    const query = forgotUsername.trim().toLowerCase();
    if (!query) {
      setErrorMsg("Enter your registered Username or Email.");
      return;
    }

    setLoading(true);
    try {
      if (roleTab === "lab") {
        let found: any = null;
        try {
          const { data: rows } = await supabase.from("labs").select("*");
          found = (rows || []).find(
            (l: any) =>
              (l.username || "").toLowerCase() === query ||
              (l.email || "").toLowerCase() === query
          );
        } catch {
          found = null;
        }

        if (!found) {
          const cached = JSON.parse(
            localStorage.getItem("drn_saas_labs") || "[]"
          );
          found = cached.find(
            (l: any) =>
              (l.username || "").toLowerCase() === query ||
              (l.email || "").toLowerCase() === query
          );
        }

        if (!found) {
          setErrorMsg("No Lab account found matching that username/email.");
          return;
        }

        const mobile = String(found.phone || found.mobile || "").trim();
        const email = String(found.email || found.gmail || "").trim();
        if (!mobile && !email) {
          setErrorMsg(
            "No registered mobile number or Gmail found on this lab account. Contact Master Admin."
          );
          return;
        }

        setForgotAccount({
          role: "lab",
          accountKey: `lab:${(found.username || query).toLowerCase()}`,
          record: found,
          mobile,
          email,
        });
        setForgotChannel(mobile ? "mobile" : "email");
        setForgotOtpSent(false);
        setForgotOtpCode("");
        setForgotOtpVerified(false);
      } else {
        let foundB2B: any = null;
        try {
          const { data: bRows } = await supabase
            .from("b2b_partners")
            .select("*");
          foundB2B = (bRows || []).find(
            (b: any) =>
              (b.b2b_username || b.username || "").toLowerCase() === query ||
              (b.email || "").toLowerCase() === query
          );
        } catch {
          foundB2B = null;
        }

        if (!foundB2B) {
          const cachedB2B = JSON.parse(
            localStorage.getItem("drn_b2b_partners") || "[]"
          );
          foundB2B = cachedB2B.find(
            (b: any) =>
              (b.b2b_username || b.username || "").toLowerCase() === query ||
              (b.email || "").toLowerCase() === query
          );
        }

        if (!foundB2B) {
          setErrorMsg("No B2B Partner account found matching that username/email.");
          return;
        }

        const mobile = String(foundB2B.phone || foundB2B.mobile || "").trim();
        const email = String(foundB2B.email || foundB2B.gmail || "").trim();
        if (!mobile && !email) {
          setErrorMsg(
            "No registered mobile number or Gmail found on this B2B account. Contact your Lab."
          );
          return;
        }

        setForgotAccount({
          role: "b2b",
          accountKey: `b2b:${(
            foundB2B.b2b_username ||
            foundB2B.username ||
            query
          ).toLowerCase()}`,
          record: foundB2B,
          mobile,
          email,
        });
        setForgotChannel(mobile ? "mobile" : "email");
        setForgotOtpSent(false);
        setForgotOtpCode("");
        setForgotOtpVerified(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendForgotOtp = async (channel: "mobile" | "email") => {
    if (!forgotAccount) return;
    setForgotChannel(channel);
    const dest =
      channel === "mobile" ? forgotAccount.mobile : forgotAccount.email;
    if (!dest) {
      setErrorMsg(
        `No registered ${
          channel === "mobile" ? "mobile number" : "Gmail"
        } saved for this account.`
      );
      return;
    }
    setErrorMsg("");
    const sent = await dispatchAccountOtp({
      accountKey: forgotAccount.accountKey,
      channel,
      destination: dest,
      purpose: "FORGOT_PASSWORD",
    });
    setForgotOtpSent(true);
    setInfoMsg(`${sent.infoText} (Demo OTP: ${sent.code})`);
  };

  const handleVerifyForgotOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotAccount) return;
    if (!verifyAccountOtp(forgotAccount.accountKey, forgotOtpCode)) {
      setErrorMsg("Invalid or expired OTP. Please try again.");
      return;
    }
    setErrorMsg("");
    setForgotOtpVerified(true);
    setInfoMsg("OTP verified! Set your new password below.");
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotAccount || !forgotOtpVerified) return;
    if (resetNewPassword.trim().length < 4) {
      setErrorMsg("New password must be at least 4 characters.");
      return;
    }
    if (resetNewPassword.trim() !== resetConfirmPassword.trim()) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    try {
      const nextPass = resetNewPassword.trim();
      if (forgotAccount.role === "lab") {
        const cached = JSON.parse(
          localStorage.getItem("drn_saas_labs") || "[]"
        );
        const updatedCached = cached.map((l: any) =>
          l.id === forgotAccount.record.id ||
          l.username === forgotAccount.record.username
            ? { ...l, password: nextPass }
            : l
        );
        localStorage.setItem("drn_saas_labs", JSON.stringify(updatedCached));

        if (
          forgotAccount.record.id &&
          !String(forgotAccount.record.id).startsWith("LAB-")
        ) {
          await supabase
            .from("labs")
            .update({ password: nextPass })
            .eq("id", forgotAccount.record.id);
        }
        setUsername(forgotAccount.record.username || "");
      } else {
        const cachedB2B = JSON.parse(
          localStorage.getItem("drn_b2b_partners") || "[]"
        );
        const updatedB2B = cachedB2B.map((b: any) =>
          b.id === forgotAccount.record.id ||
          (b.b2b_username || b.username) ===
            (forgotAccount.record.b2b_username || forgotAccount.record.username)
            ? { ...b, b2b_password: nextPass, password: nextPass }
            : b
        );
        localStorage.setItem("drn_b2b_partners", JSON.stringify(updatedB2B));

        if (
          forgotAccount.record.id &&
          !String(forgotAccount.record.id).startsWith("local-")
        ) {
          await supabase
            .from("b2b_partners")
            .update({ b2b_password: nextPass })
            .eq("id", forgotAccount.record.id);
        }
        setUsername(
          forgotAccount.record.b2b_username ||
            forgotAccount.record.username ||
            ""
        );
      }

      setForgotMode(false);
      setForgotAccount(null);
      setResetNewPassword("");
      setResetConfirmPassword("");
      setPassword("");
      setInfoMsg("Password reset successful! Sign in with your new password.");
    } finally {
      setLoading(false);
    }
  };

  if (stage !== "login") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black px-4 select-none overflow-hidden">
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
            stage === "reveal" ? "opacity-100" : "opacity-0"
          }`}
          style={{
            background:
              "radial-gradient(circle at 50% 48%, rgba(14, 116, 214, 0.18) 0%, rgba(0, 0, 0, 0.96) 62%, #000000 100%)",
          }}
        />

        <div
          className={`relative z-10 flex flex-col items-center text-center transition-opacity duration-500 ${
            stage === "reveal" ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className={`mb-2 md:mb-3 text-xl sm:text-2xl md:text-3xl font-extrabold tracking-[0.18em] uppercase transition-all duration-500 ${
              visibleWords >= 1
                ? "opacity-100 translate-y-0 scale-100"
                : "opacity-0 translate-y-3 scale-95"
            }`}
            style={{
              backgroundImage:
                "linear-gradient(180deg, #ffffff 15%, #7dd3fc 55%, #0284c7 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 0 14px rgba(56, 189, 248, 0.55))",
            }}
          >
            WELCOME TO
          </div>

          <h1 className="flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 md:gap-x-5 text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-wider uppercase leading-tight">
            {[
              { word: "DRN", step: 2 },
              { word: "DIGITAL", step: 3 },
              { word: "LAB", step: 4 },
              { word: "SOFTWARE", step: 5 },
            ].map((item) => (
              <span
                key={item.word}
                className={`inline-block transition-all duration-500 ${
                  visibleWords >= item.step
                    ? "opacity-100 translate-y-0 scale-100 blur-0"
                    : "opacity-0 translate-y-4 scale-90 blur-sm"
                }`}
                style={{
                  backgroundImage:
                    "linear-gradient(180deg, #ffffff 18%, #bae6fd 48%, #38bdf8 75%, #0369a1 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  filter: "drop-shadow(0 0 22px rgba(56, 189, 248, 0.65))",
                }}
              >
                {item.word}
              </span>
            ))}
          </h1>

          <p
            className={`mt-4 md:mt-5 text-xs sm:text-sm md:text-base font-semibold tracking-[0.26em] text-sky-200/90 uppercase transition-all duration-700 ${
              visibleWords >= 6
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-2"
            }`}
            style={{
              textShadow: "0 0 12px rgba(56, 189, 248, 0.45)",
            }}
          >
            CLOUD LABORATORY INFORMATION MANAGEMENT SYSTEM
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-sky-500/30 bg-slate-900/90 p-7 shadow-2xl backdrop-blur-md">
        <div className="text-center mb-6">
          <h1
            className="text-2xl sm:text-3xl font-black tracking-wide uppercase"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #ffffff 20%, #7dd3fc 65%, #0284c7 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            DRN DIGITAL LAB
          </h1>
          <p className="mt-1 text-xs tracking-widest text-sky-300/80 uppercase">
            Cloud Diagnostic &amp; B2B Portal
          </p>
        </div>

        {infoMsg && (
          <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
            {infoMsg}
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-300">
            {errorMsg}
          </div>
        )}

        {pendingDeviceLogin ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 className="text-sm font-black uppercase text-amber-300">
                {pendingDeviceLogin.requiresDeviceRemoval
                  ? "Device Limit Reached — OTP & Remove Device"
                  : "New Device OTP Verification"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPendingDeviceLogin(null);
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                className="text-xs font-bold text-slate-400 hover:text-white"
              >
                ← Back
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSendDeviceOtp("mobile")}
                className={`rounded-lg py-2 text-xs font-bold border ${
                  deviceOtpChannel === "mobile"
                    ? "bg-sky-600 border-sky-400 text-white"
                    : "bg-slate-950 border-slate-700 text-slate-300"
                }`}
              >
                Mobile OTP{" "}
                {pendingDeviceLogin.mobile
                  ? `(${maskContactTarget("mobile", pendingDeviceLogin.mobile)})`
                  : "(Not Set)"}
              </button>
              <button
                type="button"
                onClick={() => handleSendDeviceOtp("email")}
                className={`rounded-lg py-2 text-xs font-bold border ${
                  deviceOtpChannel === "email"
                    ? "bg-sky-600 border-sky-400 text-white"
                    : "bg-slate-950 border-slate-700 text-slate-300"
                }`}
              >
                Gmail OTP{" "}
                {pendingDeviceLogin.email
                  ? `(${maskContactTarget("email", pendingDeviceLogin.email)})`
                  : "(Not Set)"}
              </button>
            </div>

            {!deviceOtpVerified && (
              <form onSubmit={handleVerifyDeviceOtp} className="space-y-3">
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={deviceOtpInput}
                  onChange={(e) =>
                    setDeviceOtpInput(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder={
                    deviceOtpSent
                      ? "Enter 6-digit OTP"
                      : "Click Mobile/Gmail OTP above & enter 6-digit code"
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-center text-lg font-bold tracking-widest text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold uppercase text-white hover:bg-emerald-500"
                >
                  Verify OTP
                </button>
              </form>
            )}

            <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase text-sky-300">
                Logged-In Devices ({removableDevices.length}) —{" "}
                {String(pendingDeviceLogin.plan || "")
                  .toLowerCase()
                  .includes("pro")
                  ? "Pro Limit: 3 PC + 2 Mobile"
                  : "Simple Limit: 1 PC + 1 Mobile"}
              </div>
              {removableDevices.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No other devices currently logged in.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {removableDevices.map((dev) => (
                    <div
                      key={dev.device_id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {dev.device_label}{" "}
                          <span className="text-[10px] uppercase text-sky-400">
                            [{dev.device_type}]
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Active:{" "}
                          {new Date(dev.last_active_at).toLocaleString()}
                        </div>
                      </div>
                      {pendingDeviceLogin.requiresDeviceRemoval && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveDeviceAndLogin(dev.device_id)
                          }
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-500 shrink-0"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : forgotMode ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 className="text-sm font-black uppercase text-sky-400">
                Forgot Password — OTP Recovery
              </h2>
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setForgotAccount(null);
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                className="text-xs font-bold text-slate-400 hover:text-white"
              >
                ← Login
              </button>
            </div>

            {!forgotAccount ? (
              <form onSubmit={handleFindForgotAccount} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1.5">
                    Registered {roleTab === "lab" ? "Lab" : "B2B"} Username /
                    Email
                  </label>
                  <input
                    type="text"
                    required
                    value={forgotUsername}
                    onChange={(e) => setForgotUsername(e.target.value)}
                    placeholder="Enter username or registered email"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-sky-600 py-2.5 text-xs font-bold uppercase text-white hover:bg-sky-500"
                >
                  {loading ? "Searching..." : "Find Registered Mobile / Gmail"}
                </button>
              </form>
            ) : !forgotOtpVerified ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-300">
                  Choose where to receive your OTP (registered at sign-up):
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendForgotOtp("mobile")}
                    className={`rounded-lg py-2 text-xs font-bold border ${
                      forgotChannel === "mobile"
                        ? "bg-sky-600 border-sky-400 text-white"
                        : "bg-slate-950 border-slate-700 text-slate-300"
                    }`}
                  >
                    Mobile OTP{" "}
                    {forgotAccount.mobile
                      ? `(${maskContactTarget("mobile", forgotAccount.mobile)})`
                      : "(None)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendForgotOtp("email")}
                    className={`rounded-lg py-2 text-xs font-bold border ${
                      forgotChannel === "email"
                        ? "bg-sky-600 border-sky-400 text-white"
                        : "bg-slate-950 border-slate-700 text-slate-300"
                    }`}
                  >
                    Gmail OTP{" "}
                    {forgotAccount.email
                      ? `(${maskContactTarget("email", forgotAccount.email)})`
                      : "(None)"}
                  </button>
                </div>

                <form onSubmit={handleVerifyForgotOtp} className="space-y-3">
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={forgotOtpCode}
                    onChange={(e) =>
                      setForgotOtpCode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder={
                      forgotOtpSent
                        ? "Enter 6-digit OTP"
                        : "Select Mobile or Gmail OTP above"
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-center text-lg font-bold tracking-widest text-white"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold uppercase text-white hover:bg-emerald-500"
                  >
                    Verify OTP
                  </button>
                </form>
              </div>
            ) : (
              <form onSubmit={handleSaveResetPassword} className="space-y-3">
                <input
                  type="password"
                  required
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-sky-600 py-2.5 text-xs font-bold uppercase text-white hover:bg-sky-500"
                >
                  Save New Password
                </button>
              </form>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950/80 p-1.5 mb-6 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setRoleTab("lab");
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                className={`py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg transition ${
                  roleTab === "lab"
                    ? "bg-sky-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Laboratory Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab("b2b");
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                className={`py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg transition ${
                  roleTab === "b2b"
                    ? "bg-sky-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                B2B Partner Login
              </button>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  {roleTab === "lab"
                    ? "Lab Username"
                    : "B2B Partner Username"}
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={
                    roleTab === "lab"
                      ? "Enter lab username"
                      : "Enter B2B username"
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  autoComplete="username"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-4 py-3 pr-16 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-sky-400 hover:text-sky-300"
                  >
                    {showPassword ? "HIDE" : "SHOW"}
                  </button>
                </div>

                <div className="mt-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setForgotUsername(username);
                      setForgotAccount(null);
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

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-lg hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 transition"
              >
                {loading ? "Signing In..." : "Sign In"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}