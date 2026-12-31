
import { supabase } from "@/lib/supabase";

export interface DeviceSessionEntry {
  device_id: string;
  device_type: "pc" | "mobile";
  device_label: string;
  logged_in_at: string;
  last_active_at: string;
}

export interface LabQuotaState {
  id: string;
  plan?: string;
  plan_tier?: string;
  status?: string;
  subscription_status?: string;
  is_trial?: boolean;
  trial_days?: number;
  machine_interface_unlocked?: boolean;
  machine_interface_addon?: boolean;
  expiry_date?: string;
  monthly_limit?: number;
  used_entries?: number;
  usage_month?: string;
  extra_credits?: number;
  phone?: string;
  email?: string;
  active_devices?: DeviceSessionEntry[];
}

export function isTrialPlanValue(lab?: LabQuotaState | null): boolean {
  if (!lab) return false;
  const plan = String(lab.plan || lab.plan_tier || "").toLowerCase();
  const status = String(lab.status || lab.subscription_status || "").toLowerCase();
  return (
    Boolean(lab.is_trial) ||
    plan.includes("trial") ||
    status.includes("trial") ||
    Number(lab.trial_days || 0) > 0
  );
}

export function isMachineInterfaceUnlocked(lab?: LabQuotaState | null): boolean {
  if (!lab) return false;
  if (isTrialPlanValue(lab)) return false;
  return Boolean(lab.machine_interface_unlocked || lab.machine_interface_addon);
}

function isProPlanValue(plan?: string, lab?: LabQuotaState | null): boolean {
  if (lab && isTrialPlanValue(lab)) return true;
  const p = String(plan || lab?.plan || lab?.plan_tier || "").toLowerCase();
  return p.includes("pro") || p.includes("trial");
}

function isRealSupabaseId(id?: string | null): boolean {
  return Boolean(id) && !String(id).startsWith("LAB-");
}

function safeWriteLocalStorage(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota/privacy errors
  }
}

function normalizeOtpKey(accountKey: string): string {
  return `drn_otp_context_${String(accountKey || "").trim().toLowerCase()}`;
}

export function getCurrentMonthStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function normalizeLabMonthlyUsage<T extends LabQuotaState>(lab: T): T {
  const currentMonth = getCurrentMonthStr();
  if (lab.usage_month && lab.usage_month !== currentMonth) {
    return {
      ...lab,
      used_entries: 0,
      usage_month: currentMonth,
    };
  }
  return {
    ...lab,
    usage_month: lab.usage_month || currentMonth,
  };
}

export function isLabSubscriptionActive(lab: LabQuotaState | null): boolean {
  if (!lab) return true;
  if (lab.plan === "inactive") return false;
  if (lab.expiry_date) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(lab.expiry_date);
    exp.setHours(0, 0, 0, 0);
    if (exp < today) return false;
  }
  return true;
}

export function getQuotaSummary(lab: LabQuotaState | null) {
  if (!lab || isProPlanValue(lab.plan, lab)) {
    return {
      isUnlimited: true,
      used: Number(lab?.used_entries ?? 0),
      limit: Infinity,
      remainingBase: Infinity,
      extraCredits: Number(lab?.extra_credits ?? 0),
      remainingTotal: Infinity,
    };
  }

  const normalized = normalizeLabMonthlyUsage(lab);
  const limit = Number(normalized.monthly_limit ?? 300);
  const used = Number(normalized.used_entries ?? 0);
  const extraCredits = Number(normalized.extra_credits ?? 0);
  const remainingBase = Math.max(0, limit - used);
  const remainingTotal = remainingBase + extraCredits;

  return {
    isUnlimited: false,
    used,
    limit,
    remainingBase,
    extraCredits,
    remainingTotal,
  };
}

export function canEnrollPatient(lab: LabQuotaState | null): {
  allowed: boolean;
  reason?: string;
} {
  if (!lab) return { allowed: true };
  if (!isLabSubscriptionActive(lab)) {
    return {
      allowed: false,
      reason:
        "Subscription is inactive or expired. Please renew to enroll patients.",
    };
  }
  if (isProPlanValue(lab.plan, lab)) return { allowed: true };

  const quota = getQuotaSummary(lab);
  if (quota.remainingTotal > 0) {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: `Monthly limit (${quota.limit}) reached and 0 extra enrollment credits remaining. Buy a credit pack or upgrade to Pro.`,
  };
}

export async function consumeBilledEntryCredit(
  lab: LabQuotaState | null
): Promise<LabQuotaState | null> {
  if (!lab) return lab;

  const normalized = normalizeLabMonthlyUsage(lab);
  const currentMonth = getCurrentMonthStr();

  if (isProPlanValue(normalized.plan, normalized)) {
    const nextUsed = Number(normalized.used_entries ?? 0) + 1;
    const updated = {
      ...normalized,
      used_entries: nextUsed,
      usage_month: currentMonth,
    };
    safeWriteLocalStorage("drn_active_lab", JSON.stringify(updated));
    if (isRealSupabaseId(updated.id)) {
      try {
        await supabase
          .from("labs")
          .update({ used_entries: nextUsed, usage_month: currentMonth })
          .eq("id", updated.id);
      } catch {
        // Ignore network/offline update issue
      }
    }
    return updated;
  }

  const limit = Number(normalized.monthly_limit ?? 300);
  const used = Number(normalized.used_entries ?? 0);
  let extra = Number(normalized.extra_credits ?? 0);
  const nextUsed = used + 1;

  if (used >= limit && extra > 0) {
    extra = Math.max(0, extra - 1);
  }

  const updated = {
    ...normalized,
    used_entries: nextUsed,
    usage_month: currentMonth,
    extra_credits: extra,
  };

  safeWriteLocalStorage("drn_active_lab", JSON.stringify(updated));
  safeWriteLocalStorage("drn_lab_extra_credits", String(extra));

  if (isRealSupabaseId(updated.id)) {
    try {
      await supabase
        .from("labs")
        .update({
          used_entries: nextUsed,
          usage_month: currentMonth,
          extra_credits: extra,
        })
        .eq("id", updated.id);
    } catch {
      // Ignore network/offline update issue
    }
  }

  return updated;
}

export async function consumeEnrollmentCredit(
  lab: LabQuotaState | null
): Promise<LabQuotaState | null> {
  return consumeBilledEntryCredit(lab);
}

export function getCurrentDeviceInfo(): {
  device_id: string;
  device_type: "pc" | "mobile";
  device_label: string;
} {
  if (typeof window === "undefined") {
    return {
      device_id: "server-device",
      device_type: "pc",
      device_label: "Server Session",
    };
  }

  let deviceId = "";
  try {
    // Keep the same browser identity used by the Lab dashboard.
    // Migrate the older login key without generating a second device ID.
    const dashboardId = localStorage.getItem("drn_device_id") || "";
    const loginId = localStorage.getItem("drn_device_fingerprint_id") || "";
    deviceId = dashboardId || loginId;
    if (!deviceId) {
      deviceId = `DEV-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    }
    localStorage.setItem("drn_device_id", deviceId);
    localStorage.setItem("drn_device_fingerprint_id", deviceId);
  } catch {
    deviceId = `DEV-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }

  const ua = navigator.userAgent || "";
  const isMobile = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(
    ua
  );
  const deviceType: "pc" | "mobile" = isMobile ? "mobile" : "pc";

  let osLabel = isMobile ? "Mobile" : "Computer";
  if (/Windows/i.test(ua)) osLabel = "Windows PC";
  else if (/Mac OS/i.test(ua) && !isMobile) osLabel = "Mac PC";
  else if (/Linux/i.test(ua) && !isMobile) osLabel = "Linux PC";
  else if (/Android/i.test(ua)) osLabel = "Android Mobile";
  else if (/iPhone|iPad/i.test(ua)) osLabel = "iPhone / iPad";

  let browserLabel = "Browser";
  if (/Edg\//i.test(ua)) browserLabel = "Edge";
  else if (/Chrome\//i.test(ua)) browserLabel = "Chrome";
  else if (/Firefox\//i.test(ua)) browserLabel = "Firefox";
  else if (/Safari\//i.test(ua)) browserLabel = "Safari";

  return {
    device_id: deviceId,
    device_type: deviceType,
    device_label: `${osLabel} (${browserLabel})`,
  };
}

export function getPlanDeviceLimits(plan?: string): {
  maxPc: number;
  maxMobile: number;
} {
  if (isProPlanValue(plan)) {
    return { maxPc: 3, maxMobile: 2 };
  }
  return { maxPc: 1, maxMobile: 1 };
}

export function getStoredAccountDevices(
  accountKey: string
): DeviceSessionEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const map = JSON.parse(
      localStorage.getItem("drn_account_devices_v1") || "{}"
    );
    return Array.isArray(map[accountKey]) ? map[accountKey] : [];
  } catch {
    return [];
  }
}

export function saveStoredAccountDevices(
  accountKey: string,
  devices: DeviceSessionEntry[]
): void {
  if (typeof window === "undefined") return;
  try {
    const map = JSON.parse(
      localStorage.getItem("drn_account_devices_v1") || "{}"
    );
    map[accountKey] = devices;
    safeWriteLocalStorage("drn_account_devices_v1", JSON.stringify(map));
  } catch {
    // Ignore storage error
  }
}

export function maskContactTarget(
  channel: "mobile" | "email",
  value: string
): string {
  const clean = (value || "").trim();
  if (!clean) return "";
  if (channel === "mobile") {
    const digits = clean.replace(/\D/g, "");
    if (digits.length >= 4) {
      return `******${digits.slice(-4)}`;
    }
    return clean;
  }
  const [userPart, domainPart] = clean.split("@");
  if (!domainPart) return clean;
  const shown = userPart.slice(0, 2);
  return `${shown}***@${domainPart}`;
}

/**
 * Sends an OTP using the server-generated OTP endpoint.
 * The OTP itself is never returned to or stored in the browser.
 */
export async function dispatchAccountOtp(params: {
  accountKey: string;
  channel: "mobile" | "email";
  destination: string;
  purpose: string;
}): Promise<{ code: string; infoText: string }> {
  const cleanDest = (params.destination || "").trim().toLowerCase();

  if (!cleanDest) {
    throw new Error(
      `No registered ${
        params.channel === "mobile" ? "mobile number" : "email"
      } found.`
    );
  }

  if (params.channel === "mobile") {
    throw new Error(
      "SMS OTP is not enabled. Please select Gmail OTP."
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanDest)) {
    throw new Error("Please enter a valid Gmail/email address.");
  }

  const cleanPurpose = String(params.purpose || "").trim().toUpperCase();

  if (!cleanPurpose) {
    throw new Error("OTP purpose is missing.");
  }

  const res = await fetch("/api/send-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: cleanDest,
      purpose: cleanPurpose,
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok || data?.success !== true) {
    throw new Error(
      data?.error ||
        "Failed to send OTP email. Please try again."
    );
  }

  // Store only the email and purpose needed for the later server check.
  // Never store the OTP code in browser storage.
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(
        normalizeOtpKey(params.accountKey),
        JSON.stringify({
          email: cleanDest,
          purpose: cleanPurpose,
        })
      );
    } catch {
      throw new Error("Could not prepare OTP verification. Please try again.");
    }
  }

  const masked = maskContactTarget("email", cleanDest);

  return {
    code: "",
    infoText: `6-digit OTP sent to registered Email ${masked}.`,
  };
}

/**
 * Verifies the OTP through the server endpoint.
 * This function is asynchronous. Callers must use await.
 */
export async function verifyAccountOtp(
  accountKey: string,
  enteredCode: string
): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const cleanCode = String(enteredCode || "").trim();

  if (!/^\d{6}$/.test(cleanCode)) {
    return false;
  }

  const storageKey = normalizeOtpKey(accountKey);

  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return false;

    const context = JSON.parse(raw);

    if (!context?.email || !context?.purpose) {
      sessionStorage.removeItem(storageKey);
      return false;
    }

    const res = await fetch("/api/auth/verify-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: context.email,
        purpose: context.purpose,
        code: cleanCode,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || data?.success !== true) {
      return false;
    }

    // Remove local context after successful server verification.
    sessionStorage.removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}
