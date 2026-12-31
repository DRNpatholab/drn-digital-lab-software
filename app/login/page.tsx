"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  DeviceSessionEntry,
  getCurrentDeviceInfo,
  getPlanDeviceLimits,
  getStoredAccountDevices,
  maskContactTarget,
  normalizeLabMonthlyUsage,
  saveStoredAccountDevices,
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
  revokedDeviceReauth?: boolean;
  remoteLabId?: string;
}


function formatOtpBanner(infoText: string): string {
  return infoText;
}

async function sendServerOtp(email: string, purpose: string): Promise<string> {
  const response = await fetch("/api/send-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, purpose }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.error || "Unable to send OTP.");
  }

  return data.message || "OTP sent to your registered email.";
}

async function verifyServerOtp(
  email: string,
  purpose: string,
  code: string
): Promise<boolean> {
  const response = await fetch("/api/auth/verify-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, purpose, code }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    throw new Error(data.error || "Invalid or expired OTP.");
  }

  return true;
}

function extractAccountEmail(record: any, fallbackUser?: string): string {
  const candidates = [
    record?.email,
    record?.gmail,
    record?.contact_email,
    record?.owner_email,
    record?.lab_email,
    record?.admin_email,
    record?.user_email,
    fallbackUser,
  ];
  for (const val of candidates) {
    const cleaned = String(val || "").trim();
    if (cleaned && cleaned.includes("@")) {
      return cleaned;
    }
  }
  return "";
}

function isTrialLabRecord(record: any): boolean {
  if (!record) return false;
  const status = String(record.status || record.subscription_status || "")
    .trim()
    .toLowerCase();
  const plan = String(record.plan || record.plan_tier || "")
    .trim()
    .toLowerCase();
  return (
    Boolean(record.is_trial) ||
    status.includes("trial") ||
    plan.includes("trial") ||
    Number(record.trial_days || 0) > 0
  );
}

function resolveEffectivePlan(record: any, explicitPlan?: string): string {
  if (isTrialLabRecord(record)) {
    return "pro";
  }
  const raw = String(
    explicitPlan || record?.plan || record?.plan_tier || ""
  ).toLowerCase();
  return raw.includes("pro") ? "pro" : "starter";
}

function mergeDeviceLists(
  accountKey: string,
  recordDevices: DeviceSessionEntry[]
): DeviceSessionEntry[] {
  const storedDevices = getStoredAccountDevices(accountKey);
  let sessionDevices: DeviceSessionEntry[] = [];
  if (typeof window !== "undefined") {
    try {
      const rawSession = sessionStorage.getItem(
        `drn_devices_${accountKey}`
      );
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (Array.isArray(parsed)) sessionDevices = parsed;
      }
    } catch {
      sessionDevices = [];
    }
  }

  const combined: DeviceSessionEntry[] = [];
  for (const list of [recordDevices, storedDevices, sessionDevices]) {
    for (const item of list) {
      if (!item || !item.device_id) continue;
      const existingIdx = combined.findIndex(
        (d) => d.device_id === item.device_id
      );
      if (existingIdx < 0) {
        combined.push(item);
      } else {
        const prev = combined[existingIdx];
        const prevTime = new Date(prev.last_active_at || 0).getTime();
        const nextTime = new Date(item.last_active_at || 0).getTime();
        combined[existingIdx] = {
          ...prev,
          ...item,
          last_active_at:
            nextTime >= prevTime ? item.last_active_at : prev.last_active_at,
        };
      }
    }
  }
  return combined;
}

export default function HomeLoginPage() {
  const router = useRouter();
  const [stage, setStage] = useState<SplashStage>("black_in");
  const [visibleWords, setVisibleWords] = useState<number>(0);

  const [username, setUsername] = useState("");
  const [rememberedEmail, setRememberedEmail] = useState("");
  const [password, setPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  // Device OTP & Active Device Removal state (Gmail OTP only)
  const [pendingDeviceLogin, setPendingDeviceLogin] =
    useState<PendingLoginContext | null>(null);
  const [deviceOtpChannel, setDeviceOtpChannel] = useState<"email">("email");
  const [deviceOtpEmailInput, setDeviceOtpEmailInput] = useState("");
  const [deviceOtpSent, setDeviceOtpSent] = useState(false);
  const [deviceOtpPurpose, setDeviceOtpPurpose] = useState("NEW_DEVICE_LOGIN");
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
  const [forgotChannel, setForgotChannel] = useState<"email">("email");
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotOtpCode, setForgotOtpCode] = useState("");
  const [forgotOtpVerified, setForgotOtpVerified] = useState(false);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const rememberedUser = localStorage.getItem("drn_remembered_username");
      const savedEmail = localStorage.getItem("drn_remembered_email") || "";
      if (savedEmail) {
        setRememberedEmail(savedEmail);
      }
      if (rememberedUser) {
        setUsername(rememberedUser);
        setKeepSignedIn(true);
      } else if (savedEmail) {
        setUsername(savedEmail);
        setKeepSignedIn(true);
      }
    }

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

  const persistRememberedUser = (rawUser: string, resolvedEmail?: string) => {
    if (typeof window === "undefined") return;
    if (keepSignedIn) {
      localStorage.setItem("drn_remembered_username", rawUser);
      const emailToSave = (
        resolvedEmail || (rawUser.includes("@") ? rawUser : "")
      ).trim();
      if (emailToSave) {
        localStorage.setItem("drn_remembered_email", emailToSave);
        setRememberedEmail(emailToSave);
      }
    } else {
      localStorage.removeItem("drn_remembered_username");
      localStorage.removeItem("drn_remembered_email");
      setRememberedEmail("");
    }
  };

  const activateMasterAdminSession = async (credentials: {
    email?: string;
    password?: string;
    accessToken?: string;
  }) => {
    const response = await fetch("/api/auth/master-admin-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ ...credentials, keepSignedIn }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      throw new Error(data.error || "Unable to create Master Admin session.");
    }
    if (typeof window !== "undefined") {
      sessionStorage.setItem("drn_master_admin_auth", "1");
      sessionStorage.setItem("drn_master_session_active", "1");
    }
    router.replace("/admin");
  };

  const persistAccountEmailFallback = async (
    ctx: PendingLoginContext,
    emailValue: string
  ) => {
    const clean = emailValue.trim();
    if (!clean || !clean.includes("@")) return;
    if (typeof window !== "undefined") {
      try {
        if (keepSignedIn) {
          localStorage.setItem("drn_remembered_email", clean);
        }
        setRememberedEmail(clean);

        if (ctx.role === "lab") {
          const cached = JSON.parse(
            localStorage.getItem("drn_saas_labs") || "[]"
          );
          if (Array.isArray(cached)) {
            const updated = cached.map((l: any) =>
              l.id === ctx.record?.id || l.username === ctx.record?.username
                ? { ...l, email: clean, gmail: clean }
                : l
            );
            localStorage.setItem("drn_saas_labs", JSON.stringify(updated));
          }
        } else {
          const cachedB2B = JSON.parse(
            localStorage.getItem("drn_b2b_partners") || "[]"
          );
          if (Array.isArray(cachedB2B)) {
            const updatedB2B = cachedB2B.map((b: any) =>
              b.id === ctx.record?.id ||
              (b.b2b_username || b.username) ===
                (ctx.record?.b2b_username || ctx.record?.username)
                ? { ...b, email: clean, gmail: clean }
                : b
            );
            localStorage.setItem(
              "drn_b2b_partners",
              JSON.stringify(updatedB2B)
            );
          }
        }
      } catch {
        // Ignore cache write errors
      }
    }

    if (ctx.record?.id && !String(ctx.record.id).startsWith("LAB-")) {
      try {
        if (ctx.role === "lab") {
          await supabase
            .from("labs")
            .update({ email: clean })
            .eq("id", ctx.record.id);
        } else if (!String(ctx.record.id).startsWith("local-")) {
          await supabase
            .from("b2b_partners")
            .update({ email: clean })
            .eq("id", ctx.record.id);
        }
      } catch {
        // Ignore if column/RLS not yet configured
      }
    }
  };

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
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(
          `drn_devices_${ctx.accountKey}`,
          JSON.stringify(updatedDevices)
        );
      } catch {
        // Ignore storage errors
      }
    }

    const maxAge = keepSignedIn ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const savedEmail = extractAccountEmail(ctx.record, ctx.email);
    if (savedEmail && keepSignedIn && typeof window !== "undefined") {
      localStorage.setItem("drn_remembered_email", savedEmail);
      setRememberedEmail(savedEmail);
    }

    if (ctx.role === "lab") {
      const trialActive = isTrialLabRecord(ctx.record);
      const effectivePlan = resolveEffectivePlan(ctx.record, ctx.plan);
      const normalizedLab = normalizeLabMonthlyUsage({
        ...ctx.record,
        email: savedEmail || ctx.record?.email || "",
        plan: effectivePlan,
        plan_tier: effectivePlan,
        trial_pro_enabled: trialActive ? true : ctx.record?.trial_pro_enabled,
        machine_interface_unlocked: false,
        machine_interface_addon: false,
        active_devices: updatedDevices,
      });
      localStorage.setItem("drn_active_lab", JSON.stringify(normalizedLab));
      sessionStorage.setItem("drn_lab_session_active", "1");
      document.cookie = `drn_role=lab; path=/; max-age=${maxAge}; SameSite=Lax`;
      // Device records are maintained in the existing browser storage and
      // lab_sessions workflow. The labs table does not contain an
      // active_devices column, so do not write this client-side cache there.
      router.replace("/lab");
    } else {
      const updatedB2B = {
        ...ctx.record,
        email: savedEmail || ctx.record?.email || "",
        active_devices: updatedDevices,
      };
      localStorage.setItem("drn_active_b2b", JSON.stringify(updatedB2B));
      sessionStorage.setItem(
        "drn_active_b2b_partner",
        JSON.stringify(updatedB2B)
      );
      document.cookie = `drn_role=b2b; path=/; max-age=${maxAge}; SameSite=Lax`;
      router.replace("/b2b");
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
    const recordDevices: DeviceSessionEntry[] = Array.isArray(
      params.record?.active_devices
    )
      ? params.record.active_devices
      : [];

    const combinedDevices = mergeDeviceLists(params.accountKey, recordDevices);

    // The remote lab_sessions row is authoritative for revoked lab devices.
    // Never allow local browser caches to bypass a remote revocation.
    let remoteLabId = "";
    let remoteDeviceRevoked = false;
    if (params.role === "lab" && typeof navigator !== "undefined" && navigator.onLine) {
      remoteLabId = String(params.record?.id || params.record?.username || "").trim();
      if (remoteLabId) {
        const { data: remoteDevice, error: remoteDeviceError } = await supabase
          .from("lab_sessions")
          .select("device_id, is_revoked")
          .eq("lab_id", remoteLabId)
          .eq("device_id", devInfo.device_id)
          .maybeSingle();
        if (remoteDeviceError) {
          setErrorMsg("Unable to verify this device with the lab server. Please check your connection and try again.");
          return;
        }
        remoteDeviceRevoked = remoteDevice?.is_revoked === true;
      }
    }

    const isKnownDevice = combinedDevices.some(
      (d) => d.device_id === devInfo.device_id
    );

    const effectivePlanStr = resolveEffectivePlan(params.record, params.plan);
    const limits = getPlanDeviceLimits(effectivePlanStr);
    const sameTypeCount = combinedDevices.filter(
      (d) =>
        d.device_type === devInfo.device_type &&
        d.device_id !== devInfo.device_id
    ).length;
    const allowedForType =
      devInfo.device_type === "pc" ? limits.maxPc : limits.maxMobile;
    const limitExceeded = !isKnownDevice && sameTypeCount >= allowedForType;

    if (isKnownDevice && !limitExceeded && !remoteDeviceRevoked) {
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
    const cleanEmail = extractAccountEmail(
      params.record,
      params.email ||
        (typeof window !== "undefined"
          ? localStorage.getItem("drn_remembered_email") || ""
          : "")
    );

    const ctx: PendingLoginContext = {
      ...params,
      plan: effectivePlanStr,
      mobile: cleanMobile,
      email: cleanEmail,
      currentDevices: combinedDevices,
      deviceInfo: devInfo,
      requiresDeviceRemoval: limitExceeded,
      revokedDeviceReauth: remoteDeviceRevoked,
      remoteLabId,
    };

    setPendingDeviceLogin(ctx);
    setDeviceOtpChannel("email");
    setDeviceOtpEmailInput(cleanEmail);
    setDeviceOtpInput("");
    setDeviceOtpVerified(false);
    setRemovableDevices(combinedDevices);

    if (cleanEmail) {
      const purpose = limitExceeded
        ? "DEVICE_LIMIT_OVERRIDE"
        : "NEW_DEVICE_LOGIN";
      setDeviceOtpPurpose(purpose);
      const message = await sendServerOtp(cleanEmail, purpose);
      setDeviceOtpSent(true);
      setInfoMsg(
        limitExceeded
          ? `Pro Lab allows max 3 computers and 2 mobiles. ${formatOtpBanner(
              message
            )} Verify Gmail OTP and remove a logged-in device below to continue.`
          : `${remoteDeviceRevoked ? "This device was previously removed. " : `New device detected (${devInfo.device_label}). `}${formatOtpBanner(
              message
            )} Verify Gmail OTP to complete login.`
      );
    } else {
      setDeviceOtpSent(false);
      setInfoMsg(
        limitExceeded
          ? "Device limit reached. Enter a Gmail address below to send OTP and remove a logged-in device."
          : `${remoteDeviceRevoked ? "This device was previously removed. " : `New device detected (${devInfo.device_label}). `}Enter a Gmail address below to send OTP.`
      );
    }
  };

  const handleSendDeviceOtp = async (channel: "email") => {
    if (!pendingDeviceLogin) return;
    setDeviceOtpChannel(channel);
    const dest = (
      deviceOtpEmailInput ||
      pendingDeviceLogin.email ||
      ""
    ).trim();
    if (!dest || !dest.includes("@")) {
      setErrorMsg(
        "Enter a valid Gmail address below, then click Gmail OTP to send the code."
      );
      return;
    }
    setErrorMsg("");
    const updatedCtx: PendingLoginContext = {
      ...pendingDeviceLogin,
      email: dest,
      record: { ...pendingDeviceLogin.record, email: dest, gmail: dest },
    };
    setPendingDeviceLogin(updatedCtx);
    await persistAccountEmailFallback(updatedCtx, dest);

    setDeviceOtpPurpose("DEVICE_LOGIN_OTP");
    const message = await sendServerOtp(dest, "DEVICE_LOGIN_OTP");
    setDeviceOtpSent(true);
    setInfoMsg(formatOtpBanner(message));
  };

  const handleVerifyDeviceOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDeviceLogin) return;
    try {
      const email = extractAccountEmail(
        pendingDeviceLogin.record,
        pendingDeviceLogin.email
      );
      await verifyServerOtp(email, deviceOtpPurpose, deviceOtpInput);
    } catch (error: any) {
      setErrorMsg(error?.message || "Invalid or expired OTP. Please check and try again.");
      return;
    }
    // A revoked lab device is reactivated only after the server confirms OTP.
    if (pendingDeviceLogin.revokedDeviceReauth && pendingDeviceLogin.remoteLabId) {
      const nowIso = new Date().toISOString();
      const { data: reactivatedRows, error: reactivateError } = await supabase
        .from("lab_sessions")
        .update({
          is_revoked: false,
          device_label: pendingDeviceLogin.deviceInfo.device_label,
          device_type: pendingDeviceLogin.deviceInfo.device_type,
          last_seen_at: nowIso,
        })
        .eq("lab_id", pendingDeviceLogin.remoteLabId)
        .eq("device_id", pendingDeviceLogin.deviceInfo.device_id)
        .eq("is_revoked", true)
        .select("device_id");
      if (reactivateError || !reactivatedRows || reactivatedRows.length === 0) {
        setDeviceOtpVerified(false);
        setErrorMsg("OTP was verified, but the removed device could not be reactivated. Please contact support or try again.");
        return;
      }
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
    const cleanLower = cleanUser.toLowerCase();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMsg("Please enter your username/email and password.");
      return;
    }

    setLoading(true);
    try {
      persistRememberedUser(cleanUser);
      const isOnline = typeof navigator === "undefined" || navigator.onLine;

      // 1. Master Admin login is verified on the server.
      // The password is never compared in the browser or stored in localStorage.
      if (isOnline && cleanUser.includes("@")) {
        const adminResponse = await fetch("/api/auth/master-admin-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            email: cleanUser,
            password: cleanPass,
            keepSignedIn,
          }),
        });
        const adminData = await adminResponse.json().catch(() => ({}));
        if (adminResponse.ok && adminData.success) {
          persistRememberedUser(cleanUser, cleanUser);
          if (typeof window !== "undefined") {
            sessionStorage.setItem("drn_master_admin_auth", "1");
            sessionStorage.setItem("drn_master_session_active", "1");
          }
          router.replace("/admin");
          return;
        }

        // If this email is the configured Master Admin email but the password
        // is wrong, show the actual Master Admin error instead of trying the
        // Lab login API and displaying a misleading Lab login error.
        if (adminData.code === "MASTER_ADMIN_INVALID") {
          setErrorMsg(adminData.error || "Master Admin password is incorrect.");
          return;
        }
        if (adminResponse.status >= 500) {
          setErrorMsg(adminData.error || "Master Admin sign-in is temporarily unavailable.");
          return;
        }
      }

      // 2. B2B Partner auto-detection (cache + Supabase)
      let matchedB2B: any = null;
      try {
        const cachedB2B = JSON.parse(
          localStorage.getItem("drn_b2b_partners") || "[]"
        );
        matchedB2B = (Array.isArray(cachedB2B) ? cachedB2B : []).find(
          (b: any) => {
            const u = String(b.b2b_username || b.username || b.email || "")
              .trim()
              .toLowerCase();
            const p = String(b.b2b_password || b.password || "").trim();
            return u === cleanLower && p === cleanPass;
          }
        );
      } catch {
        matchedB2B = null;
      }

      if (!matchedB2B && isOnline) {
        try {
          const { data: allB2BRows } = await supabase
            .from("b2b_partners")
            .select("*");
          matchedB2B = (allB2BRows || []).find((b: any) => {
            const u = String(b.b2b_username || b.username || b.email || "")
              .trim()
              .toLowerCase();
            const p = String(b.b2b_password || b.password || "").trim();
            return u === cleanLower && p === cleanPass;
          });
        } catch {
          matchedB2B = null;
        }
      }

      if (matchedB2B) {
        const b2bEmail = extractAccountEmail(matchedB2B, cleanUser);
        persistRememberedUser(cleanUser, b2bEmail);
        await evaluateDeviceAccess({
          role: "b2b",
          accountKey: `b2b:${String(
            matchedB2B.b2b_username ||
              matchedB2B.username ||
              matchedB2B.email ||
              cleanUser
          ).toLowerCase()}`,
          record: matchedB2B,
          plan: "pro",
          mobile: matchedB2B.phone || matchedB2B.mobile || "",
          email: b2bEmail,
        });
        return;
      }

      // 3. Secure Lab login through server API
      let matchedLab: any = null;

      if (isOnline) {
        const response = await fetch("/api/auth/lab-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: cleanUser,
            password: cleanPass,
          }),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.success || !data.lab) {
          setErrorMsg(data.error || "Invalid username or password.");
          return;
        }

        matchedLab = data.lab;
      } else {
        // Preserve the existing offline login fallback.
        try {
          const cachedLabs = JSON.parse(
            localStorage.getItem("drn_saas_labs") || "[]"
          );

          matchedLab = (Array.isArray(cachedLabs) ? cachedLabs : []).find(
            (l: any) => {
              const u = String(l.username || l.email || "")
                .trim()
                .toLowerCase();
              const p = String(l.password || "").trim();
              return u === cleanLower && p === cleanPass;
            }
          );
        } catch {
          matchedLab = null;
        }

        if (!matchedLab) {
          setErrorMsg(
            "Offline login failed. Connect to the internet and try again."
          );
          return;
        }
      }

      if (matchedLab) {
        const normalized = normalizeLabMonthlyUsage(matchedLab);
        const effectivePlan = resolveEffectivePlan(normalized);
        const labEmail = extractAccountEmail(normalized, cleanUser);
        persistRememberedUser(cleanUser, labEmail);
        await evaluateDeviceAccess({
          role: "lab",
          accountKey: `lab:${String(
            normalized.username || cleanUser
          ).toLowerCase()}`,
          record: {
            ...normalized,
            plan: effectivePlan,
            plan_tier: effectivePlan,
            machine_interface_unlocked: false,
          },
          plan: effectivePlan,
          mobile: normalized.phone || normalized.mobile || "",
          email: labEmail,
        });
        return;
      }

      // 4. Supabase Auth fallback (Master Admin / Lab / B2B by role metadata)
      if (isOnline && cleanUser.includes("@")) {
        const { data: authData, error: authErr } =
          await supabase.auth.signInWithPassword({
            email: cleanUser,
            password: cleanPass,
          });

        if (!authErr && authData?.user) {
          const metaRole =
            authData.user.app_metadata?.role ||
            authData.user.user_metadata?.role;

          persistRememberedUser(cleanUser, cleanUser);

          if (metaRole === "super_admin") {
            const { data: sessionData } = await supabase.auth.getSession();
            const accessToken = sessionData.session?.access_token;
            if (!accessToken) {
              setErrorMsg("Master Admin authentication token is missing. Please sign in again.");
              return;
            }
            await activateMasterAdminSession({ accessToken });
            return;
          }
          if (metaRole === "b2b") {
            const payload = { email: cleanUser, id: authData.user.id };
            await evaluateDeviceAccess({
              role: "b2b",
              accountKey: `b2b:${cleanLower}`,
              record: payload,
              plan: "pro",
              email: cleanUser,
            });
            return;
          }
          const payload = {
            email: cleanUser,
            id: authData.user.id,
            plan: "pro",
            is_trial: true,
            machine_interface_unlocked: false,
          };
          await evaluateDeviceAccess({
            role: "lab",
            accountKey: `lab:${cleanLower}`,
            record: payload,
            plan: "pro",
            email: cleanUser,
          });
          return;
        }
      }

      setErrorMsg(
        "Invalid username/email or password. Please check and try again."
      );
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
      const isOnline = typeof navigator === "undefined" || navigator.onLine;
      let foundLab: any = null;
      let foundB2B: any = null;

      if (isOnline) {
        try {
          const { data: labRows } = await supabase.from("labs").select("*");
          foundLab = (labRows || []).find(
            (l: any) =>
              String(l.username || "").toLowerCase() === query ||
              String(l.email || "").toLowerCase() === query
          );
        } catch {
          foundLab = null;
        }

        try {
          const { data: bRows } = await supabase
            .from("b2b_partners")
            .select("*");
          foundB2B = (bRows || []).find(
            (b: any) =>
              String(b.b2b_username || b.username || "").toLowerCase() ===
                query || String(b.email || "").toLowerCase() === query
          );
        } catch {
          foundB2B = null;
        }
      }

      if (!foundLab) {
        const cached = JSON.parse(
          localStorage.getItem("drn_saas_labs") || "[]"
        );
        foundLab = (Array.isArray(cached) ? cached : []).find(
          (l: any) =>
            String(l.username || "").toLowerCase() === query ||
            String(l.email || "").toLowerCase() === query
        );
      }

      if (!foundB2B) {
        const cachedB2B = JSON.parse(
          localStorage.getItem("drn_b2b_partners") || "[]"
        );
        foundB2B = (Array.isArray(cachedB2B) ? cachedB2B : []).find(
          (b: any) =>
            String(b.b2b_username || b.username || "").toLowerCase() ===
              query || String(b.email || "").toLowerCase() === query
        );
      }

      if (foundB2B) {
        const mobile = String(foundB2B.phone || foundB2B.mobile || "").trim();
        const email = extractAccountEmail(foundB2B);
        if (!email) {
          setErrorMsg(
            "No registered Gmail found on this B2B account. Contact your Lab."
          );
          return;
        }
        setForgotAccount({
          role: "b2b",
          accountKey: `b2b:${String(
            foundB2B.b2b_username || foundB2B.username || query
          ).toLowerCase()}`,
          record: foundB2B,
          mobile,
          email,
        });
        setForgotChannel("email");
        setForgotOtpSent(false);
        setForgotOtpCode("");
        setForgotOtpVerified(false);
        return;
      }

      if (foundLab) {
        const mobile = String(foundLab.phone || foundLab.mobile || "").trim();
        const email = extractAccountEmail(foundLab);
        if (!email) {
          setErrorMsg(
            "No registered Gmail found on this lab account. Contact Master Admin."
          );
          return;
        }
        setForgotAccount({
          role: "lab",
          accountKey: `lab:${String(
            foundLab.username || query
          ).toLowerCase()}`,
          record: foundLab,
          mobile,
          email,
        });
        setForgotChannel("email");
        setForgotOtpSent(false);
        setForgotOtpCode("");
        setForgotOtpVerified(false);
        return;
      }

      setErrorMsg("No Lab or B2B account found matching that username/email.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendForgotOtp = async (channel: "email") => {
    if (!forgotAccount) return;
    setForgotChannel("email");
    const dest = forgotAccount.email.trim();
    if (!dest || !dest.includes("@")) {
      setErrorMsg("No registered Gmail found for this account. Contact support.");
      return;
    }
    setErrorMsg("");
    try {
      const message = await sendServerOtp(dest, "FORGOT_PASSWORD");
      setForgotOtpSent(true);
      setInfoMsg(formatOtpBanner(message));
    } catch (error: any) {
      setErrorMsg(error?.message || "Unable to send OTP.");
    }
  };

  const handleVerifyForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotAccount) return;
    try {
      await verifyServerOtp(
        forgotAccount.email,
        "FORGOT_PASSWORD",
        forgotOtpCode
      );
    } catch (error: any) {
      setErrorMsg(error?.message || "Invalid or expired OTP. Please try again.");
      return;
    }
    setErrorMsg("");
    setForgotOtpVerified(true);
    setInfoMsg("OTP verified. Password reset still needs the protected server reset step.");
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(
      "OTP verification is complete, but secure password reset is not connected yet. Please contact Master Admin. Your password has not been changed."
    );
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
    <div className="min-h-screen flex items-center justify-center bg-[#0c1015] px-4 py-8 text-slate-100">
      <div className="w-full max-w-[400px] rounded-2xl border border-slate-800/90 bg-[#131920] p-7 shadow-2xl">
        {/* Header with Microscope Icon Badge (no Laboratory/B2B toggle tabs) */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/30 bg-[#10263a] text-sky-400">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M6 18h8" />
              <path d="M3 22h18" />
              <path d="M14 22a7 7 0 0 0 4-6.32V4h-3v4" />
              <path d="M9 4h6" />
              <path d="M12 4v7" />
              <path d="m8 14 4-3 3 2" />
            </svg>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            DRN Digital Lab
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Cloud diagnostic &amp; partner portal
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
              <h2 className="text-xs font-bold uppercase tracking-wide text-amber-300">
                {pendingDeviceLogin.requiresDeviceRemoval
                  ? "Device Limit — Gmail OTP & Remove Device"
                  : "New Device Gmail OTP Verification"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPendingDeviceLogin(null);
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                className="text-xs font-semibold text-slate-400 hover:text-white"
              >
                ← Back
              </button>
            </div>

            {!pendingDeviceLogin.email && (
              <div>
                <label className="block text-[11px] font-medium text-amber-300 mb-1">
                  Enter Gmail for OTP (saved automatically)
                </label>
                <input
                  type="email"
                  value={deviceOtpEmailInput}
                  onChange={(e) => setDeviceOtpEmailInput(e.target.value)}
                  placeholder="yourlab@gmail.com"
                  className="w-full rounded-lg border border-slate-800 bg-[#0d1217] px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-[#1593db] focus:outline-none"
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleSendDeviceOtp("email")}
                className={`rounded-lg py-2 text-xs font-semibold border ${
                  deviceOtpChannel === "email"
                    ? "bg-[#1593db] border-[#1593db] text-white"
                    : "bg-[#0d1217] border-slate-800 text-slate-300"
                }`}
              >
                Gmail OTP{" "}
                {pendingDeviceLogin.email
                  ? `(${maskContactTarget("email", pendingDeviceLogin.email)})`
                  : deviceOtpEmailInput.includes("@")
                  ? `(${maskContactTarget("email", deviceOtpEmailInput)})`
                  : "(Enter Gmail Above)"}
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
                      ? "Enter 6-digit Gmail OTP"
                      : "Click Gmail OTP above & enter code"
                  }
                  className="w-full rounded-lg border border-slate-800 bg-[#0d1217] px-4 py-2.5 text-center text-base font-bold tracking-widest text-white focus:border-[#1593db] focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-600 py-2.5 text-xs font-bold uppercase text-white hover:bg-emerald-500"
                >
                  Verify OTP
                </button>
              </form>
            )}

            <div className="rounded-lg border border-slate-800 bg-[#0d1217] p-3 space-y-2">
              <div className="text-[11px] font-semibold uppercase text-sky-400">
                Logged-In Devices ({removableDevices.length}) —{" "}
                {String(pendingDeviceLogin.plan || "")
                  .toLowerCase()
                  .includes("pro")
                  ? "Pro: 3 PC + 2 Mobile"
                  : "Simple: 1 PC + 1 Mobile"}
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
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#131920] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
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
                          className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-500 shrink-0"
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
              <h2 className="text-xs font-bold uppercase tracking-wide text-sky-400">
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
                className="text-xs font-semibold text-slate-400 hover:text-white"
              >
                ← Sign in
              </button>
            </div>

            {!forgotAccount ? (
              <form onSubmit={handleFindForgotAccount} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Registered username or email
                  </label>
                  <input
                    type="text"
                    required
                    value={forgotUsername}
                    onChange={(e) => setForgotUsername(e.target.value)}
                    placeholder="e.g. drn.lab04 or email"
                    className="w-full rounded-lg border border-slate-800 bg-[#0d1217] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#1593db] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-[#1593db] py-2.5 text-sm font-semibold text-white hover:bg-[#1282c4] disabled:opacity-50"
                >
                  {loading ? "Searching..." : "Find registered Mobile / Gmail"}
                </button>
              </form>
            ) : !forgotOtpVerified ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  A verification code will be sent to the registered Gmail:
                </p>
                <button
                  type="button"
                  onClick={() => handleSendForgotOtp("email")}
                  className="w-full rounded-lg py-2 text-xs font-semibold border bg-[#1593db] border-[#1593db] text-white"
                >
                  Gmail OTP{" "}
                  {forgotAccount.email
                    ? `(${maskContactTarget("email", forgotAccount.email)})`
                    : "(No registered Gmail)"}
                </button>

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
                        : "Click Gmail OTP above & enter code"
                    }
                    className="w-full rounded-lg border border-slate-800 bg-[#0d1217] px-3.5 py-2.5 text-center text-base font-bold tracking-widest text-white focus:border-[#1593db] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-emerald-600 py-2.5 text-xs font-bold uppercase text-white hover:bg-emerald-500"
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
                  className="w-full rounded-lg border border-slate-800 bg-[#0d1217] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#1593db] focus:outline-none"
                />
                <input
                  type="password"
                  required
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full rounded-lg border border-slate-800 bg-[#0d1217] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#1593db] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-[#1593db] py-2.5 text-sm font-semibold text-white hover:bg-[#1282c4] disabled:opacity-50"
                >
                  Save new password
                </button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Username or email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. drn.lab04"
                className="w-full rounded-lg border border-slate-800 bg-[#0d1217] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#1593db] focus:outline-none"
                autoComplete="username"
              />
              {rememberedEmail && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-sky-400/90">
                  <span className="truncate">
                    Saved Gmail: {rememberedEmail}
                  </span>
                  {username.trim().toLowerCase() !==
                    rememberedEmail.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => setUsername(rememberedEmail)}
                      className="ml-2 shrink-0 underline hover:text-sky-300"
                    >
                      Use Gmail
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-800 bg-[#0d1217] px-3.5 py-2.5 pr-11 text-sm text-white placeholder-slate-500 focus:border-[#1593db] focus:outline-none"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4"
                    >
                      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-4 w-4"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-0.5">
              <label className="flex items-center gap-2 text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-700 bg-[#0d1217] accent-[#1593db]"
                />
                <span>Keep me signed in</span>
              </label>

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
                className="font-medium text-[#2ea3e8] hover:text-[#57b8f2]"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#1593db] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1282c4] disabled:opacity-50"
            >
              {loading ? "Detecting role & signing in..." : "Sign in"}
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-slate-800/80 pt-4 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5 text-emerald-500/90">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-3.5 w-3.5"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            Encrypted clinical session
          </span>
          <button
            type="button"
            onClick={() => {
              setForgotMode(true);
              setForgotAccount(null);
              setErrorMsg("");
              setInfoMsg(
                "Need account recovery? Enter your registered username/email for OTP or contact Master Admin."
              );
            }}
            className="text-slate-400 hover:text-slate-200"
          >
            Contact support
          </button>
        </div>
      </div>
    </div>
  );
}