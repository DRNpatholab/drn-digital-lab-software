"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AdminPinGate from "@/app/components/AdminPinGate";

interface LabClient {
  id: string;
  lab_name: string;
  owner_name?: string;
  username: string;
  password: string;
  phone?: string;
  email?: string;
  city?: string;
  plan: "trial" | "simple" | "pro" | "inactive";
  billing_cycle?: "monthly" | "quarterly" | "half_yearly" | "yearly" | "trial";
  expiry_date: string;
  monthly_limit: number;
  used_entries: number;
  extra_credits: number;
  machine_interface_active: boolean;
  machine_interface_expiry?: string;
  created_at?: string;
}

interface UtrRequest {
  id: string;
  lab_id: string;
  lab_name: string;
  category: "simple" | "pro" | "credits" | "machine_interface";
  plan_label: string;
  duration_days?: number;
  amount: number;
  utr_number: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

interface IncomeEntry {
  id: string;
  date: string;
  lab_name: string;
  item: string;
  amount: number;
  mode: string;
}

interface MasterConfig {
  upi_id: string;
  upi_qr_data_url: string;
  simple_monthly_price: number;
  simple_quarterly_price: number;
  simple_half_yearly_price: number;
  simple_yearly_price: number;
  pro_monthly_price: number;
  pro_quarterly_price: number;
  pro_half_yearly_price: number;
  pro_yearly_price: number;
  credits_pack_size: number;
  credits_pack_price: number;
  machine_yearly_price: number;
  simple_free_billing_limit: number;
}

interface ConfirmActionState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

const DEFAULT_CONFIG: MasterConfig = {
  upi_id: "drndigitallab@upi",
  upi_qr_data_url: "",
  simple_monthly_price: 499,
  simple_quarterly_price: 1299,
  simple_half_yearly_price: 2499,
  simple_yearly_price: 4499,
  pro_monthly_price: 799,
  pro_quarterly_price: 2199,
  pro_half_yearly_price: 4199,
  pro_yearly_price: 7499,
  credits_pack_size: 100,
  credits_pack_price: 299,
  machine_yearly_price: 1999,
  simple_free_billing_limit: 500,
};

const BLUE_BLACK_RADIANT_STYLE: React.CSSProperties = {
  background: "linear-gradient(135deg, #050811 0%, #0f172a 45%, #1d4ed8 100%)",
  boxShadow: "0 0 12px rgba(29, 78, 216, 0.42)",
  border: "1px solid rgba(96, 165, 250, 0.45)",
};

const BLUE_BLACK_RADIANT_ACTIVE_STYLE: React.CSSProperties = {
  background: "linear-gradient(135deg, #090d16 0%, #172554 45%, #2563eb 100%)",
  boxShadow:
    "0 0 18px rgba(37, 99, 235, 0.78), 0 0 6px rgba(147, 197, 253, 0.55)",
  border: "1.5px solid #93c5fd",
};

const RED_BLACK_RADIANT_BTN_STYLE: React.CSSProperties = {
  background: "linear-gradient(135deg, #090608 0%, #7f1d1d 52%, #dc2626 100%)",
  boxShadow: "0 0 14px rgba(220, 38, 38, 0.55)",
  border: "1px solid rgba(248, 113, 113, 0.7)",
};

function formatDateOnly(val?: string): string {
  if (!val) return "—";
  return String(val).split("T")[0] || val;
}

function isValidUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(val || "").trim()
  );
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function setDaysFromToday(days: number): string {
  const base = new Date();
  base.setDate(base.getDate() + Math.max(0, Number(days) || 0));
  return base.toISOString().split("T")[0];
}

function addDays(baseDateStr: string | undefined, days: number): string {
  const now = new Date();
  const base =
    baseDateStr && new Date(baseDateStr) > now ? new Date(baseDateStr) : now;
  base.setDate(base.getDate() + days);
  return base.toISOString().split("T")[0];
}

function inferBillingCycle(
  expiryDate?: string,
  plan?: string
): "monthly" | "quarterly" | "half_yearly" | "yearly" | "trial" {
  if (plan === "trial") return "trial";
  if (!expiryDate) return "monthly";
  const daysLeft =
    (new Date(`${formatDateOnly(expiryDate)}T23:59:59`).getTime() - Date.now()) /
    (1000 * 60 * 60 * 24);
  if (daysLeft >= 300) return "yearly";
  if (daysLeft >= 150) return "half_yearly";
  if (daysLeft >= 75) return "quarterly";
  return "monthly";
}

function generateTotpSecret(length = 16): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function syncActiveLabBrowserState(
  changedLab: LabClient,
  removed = false,
  simpleLimit = 500
) {
  if (typeof window === "undefined") return;
  try {
    const rawActive = localStorage.getItem("drn_active_lab");
    const activeObj = rawActive ? JSON.parse(rawActive) : null;
    const isSameLab =
      activeObj &&
      (activeObj.id === changedLab.id ||
        (activeObj.username &&
          changedLab.username &&
          activeObj.username.toLowerCase() ===
            changedLab.username.toLowerCase()) ||
        (activeObj.lab_name &&
          changedLab.lab_name &&
          activeObj.lab_name.toLowerCase() ===
            changedLab.lab_name.toLowerCase()));

    if (removed) {
      if (isSameLab) {
        localStorage.removeItem("drn_active_lab");
        window.dispatchEvent(new Event("drn-lab-plan-updated"));
      }
      return;
    }

    const machineUnlocked =
      Boolean(changedLab.machine_interface_active);

    if (!activeObj || isSameLab) {
      const merged = {
        ...(activeObj || {}),
        ...changedLab,
        plan_tier: changedLab.plan === "pro" ? "pro" : "starter",
        is_active: changedLab.plan !== "inactive",
        machine_interface_active: machineUnlocked,
        machine_interfacing: machineUnlocked,
        machine_interfacing_enabled: machineUnlocked,
      };
      localStorage.setItem("drn_active_lab", JSON.stringify(merged));
      const mappedTier = changedLab.plan === "pro" ? "pro" : "starter";
      localStorage.setItem("drn_lab_plan_tier", mappedTier);
      localStorage.setItem(
        "drn_lab_monthly_limit",
        String(changedLab.monthly_limit ?? simpleLimit)
      );
      localStorage.setItem(
        "drn_lab_extra_credits",
        String(changedLab.extra_credits ?? 0)
      );
      localStorage.setItem(
        "drn_machine_interface_active",
        machineUnlocked ? "1" : "0"
      );
      window.dispatchEvent(
        new CustomEvent("drn-lab-plan-updated", { detail: merged })
      );
    }
  } catch {
    // Ignore localStorage parse issues
  }
}

function normalizeLabRow(r: any): LabClient {
  const planVal = r.plan || (r.plan_tier === "pro" ? "pro" : "trial");
  const expiryVal = formatDateOnly(r.expiry_date || r.subscription_ends_at || "");
  return {
    id: isValidUuid(String(r.id || "")) ? String(r.id) : makeUuid(),
    lab_name: r.lab_name || "",
    owner_name: r.owner_name || "",
    username: r.username || "",
    password: r.password || "",
    phone: r.phone || "",
    email: r.email || "",
    city: r.city || r.address || "",
    plan: planVal,
    billing_cycle: r.billing_cycle || inferBillingCycle(expiryVal, planVal),
    expiry_date: expiryVal,
    monthly_limit: Number(r.monthly_limit ?? r.monthly_patient_limit ?? 500),
    used_entries: Number(r.used_entries ?? 0),
    extra_credits: Number(r.extra_credits ?? r.extra_patient_credits ?? 0),
    machine_interface_active: Boolean(r.machine_interface_active),
    machine_interface_expiry: r.machine_interface_expiry
      ? formatDateOnly(r.machine_interface_expiry)
      : undefined,
    created_at: r.created_at || new Date().toISOString(),
  };
}

function buildLabDbPayload(lab: LabClient): Record<string, any> {
  return {
    id: isValidUuid(lab.id) ? lab.id : makeUuid(),
    lab_name: lab.lab_name,
    owner_name: lab.owner_name || "",
    username: lab.username,
    password: lab.password,
    phone: lab.phone || "",
    email: (lab.email || "").trim().toLowerCase(),
    plan: lab.plan,
    expiry_date: formatDateOnly(lab.expiry_date) || setDaysFromToday(7),
    monthly_limit: Number(lab.monthly_limit ?? 500),
    extra_credits: Number(lab.extra_credits ?? 0),
    machine_interface_active: Boolean(lab.machine_interface_active),
    machine_interface_expiry: lab.machine_interface_expiry || null,
  };
}

async function upsertLabsWithFallback(payloads: Record<string, any>[]) {
  const firstTry = await supabase
    .from("labs")
    .upsert(payloads, { onConflict: "id" })
    .select("*");

  if (!firstTry.error) {
    return { data: firstTry.data || payloads, error: null };
  }

  const minimalPayloads = payloads.map((p) => ({
    id: p.id,
    lab_name: p.lab_name,
    owner_name: p.owner_name,
    phone: p.phone,
    email: p.email || "",
  }));

  const secondTry = await supabase
    .from("labs")
    .upsert(minimalPayloads, { onConflict: "id" })
    .select("*");

  if (!secondTry.error) {
    return { data: secondTry.data || payloads, error: null };
  }

  return { data: null, error: firstTry.error };
}

export default function MasterAdminDashboard() {
  const router = useRouter();
  const [authChecking, setAuthChecking] = useState(true);
  const [labs, setLabs] = useState<LabClient[]>([]);
  const [utrQueue, setUtrQueue] = useState<UtrRequest[]>([]);
  const [incomeLog, setIncomeLog] = useState<IncomeEntry[]>([]);
  const [config, setConfig] = useState<MasterConfig>(DEFAULT_CONFIG);

  const [activeSection, setActiveSection] = useState<
    "overview" | "add_lab" | "clients" | "utr"
  >("overview");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "expiring" | "expired"
  >("all");
  const [revealedLabIds, setRevealedLabIds] = useState<Record<string, boolean>>(
    {}
  );
  const [revealModalPassword, setRevealModalPassword] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [syncingCloud, setSyncingCloud] = useState(false);

  const [editingLab, setEditingLab] = useState<LabClient | null>(null);
  const [modalDurationDays, setModalDurationDays] = useState<number>(365);
  const [modalCreditQty, setModalCreditQty] = useState<number>(100);
  const [confirmDeleteInModal, setConfirmDeleteInModal] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<
    "upi_pricing" | "security" | "backup"
  >("upi_pricing");
  const [newPassword, setNewPassword] = useState("");
  const [mfaSecret, setMfaSecret] = useState<string>("");
  const [mfaQr, setMfaQr] = useState<string>("");
  const [mfaVerifyCode, setMfaVerifyCode] = useState<string>("");
  const [mfaEnabled, setMfaEnabled] = useState<boolean>(false);

  const [newLab, setNewLab] = useState({
    lab_name: "",
    owner_name: "",
    username: "",
    password: "",
    phone: "",
    email: "",
    city: "",
    plan: "trial" as "trial" | "simple" | "pro",
    days: 7,
  });

  const [confirmModal, setConfirmModal] = useState<ConfirmActionState>({
    open: false,
    title: "",
    message: "",
    confirmLabel: "Confirm",
    danger: false,
    onConfirm: () => {},
  });

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(""), 5000);
  };

  const toggleRevealLabPassword = (id: string) => {
    setRevealedLabIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const loadLabsFromCloud = async () => {
    const rawLocal: any[] = JSON.parse(
      localStorage.getItem("drn_saas_labs") || "[]"
    );
    const localNormalized = rawLocal.map(normalizeLabRow);

    const { data: labRows, error } = await supabase
      .from("labs")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      flash(`Supabase load error: ${error.message}`);
      setLabs(localNormalized);
      return;
    }

    if (labRows && labRows.length > 0) {
      const normalized = labRows.map(normalizeLabRow);
      setLabs(normalized);
      localStorage.setItem("drn_saas_labs", JSON.stringify(normalized));
    } else if (localNormalized.length > 0) {
      const payloads = localNormalized.map(buildLabDbPayload);
      const { data: upserted, error: pushErr } =
        await upsertLabsWithFallback(payloads);

      if (!pushErr && upserted) {
        const synced = upserted.map(normalizeLabRow);
        setLabs(synced);
        localStorage.setItem("drn_saas_labs", JSON.stringify(synced));
        flash(`Synced ${synced.length} local lab(s) to Supabase cloud!`);
      } else {
        setLabs(localNormalized);
        if (pushErr) flash(`Cloud push notice: ${pushErr.message}`);
      }
    } else {
      setLabs([]);
      localStorage.setItem("drn_saas_labs", JSON.stringify([]));
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const hasMasterSession =
      (sessionStorage.getItem("drn_master_admin_auth") === "1" ||
        sessionStorage.getItem("drn_master_session_active") === "1") &&
      (document.cookie.includes("drn_role=super_admin") ||
        document.cookie.includes("drn_role=admin"));

    if (!hasMasterSession) {
      router.replace("/");
      return;
    }

    setAuthChecking(false);
    setMfaEnabled(localStorage.getItem("drn_master_2fa_enabled") === "1");

    const loadAll = async () => {
      const savedConfig = localStorage.getItem("drn_master_config");
      if (savedConfig) {
        const parsedCfg = { ...DEFAULT_CONFIG, ...JSON.parse(savedConfig) };
        setConfig(parsedCfg);
        setModalCreditQty(parsedCfg.credits_pack_size || 100);
      }

      const { data: cfgRow } = await supabase
        .from("master_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (cfgRow) {
        const merged = { ...DEFAULT_CONFIG, ...cfgRow };
        setConfig(merged);
        setModalCreditQty(merged.credits_pack_size || 100);
        localStorage.setItem("drn_master_config", JSON.stringify(merged));
      }

      await loadLabsFromCloud();

      const localUtrs: UtrRequest[] = JSON.parse(
        localStorage.getItem("drn_utr_requests") || "[]"
      ).filter((u: UtrRequest) => u.status === "pending");

      const { data: utrRows } = await supabase
        .from("payment_requests")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (utrRows && utrRows.length > 0) {
        const utrMap = new Map<string, UtrRequest>();
        for (const u of localUtrs) utrMap.set(String(u.id), u);
        for (const r of utrRows) utrMap.set(String(r.id), r);
        setUtrQueue(Array.from(utrMap.values()));
      } else {
        setUtrQueue(localUtrs);
      }

      setIncomeLog(JSON.parse(localStorage.getItem("drn_income_log") || "[]"));
    };

    void loadAll();
  }, [router]);

  const persistLabs = async (
    updatedLabs: LabClient[],
    changedLab?: LabClient
  ) => {
    const simpleLimit = Number(config.simple_free_billing_limit) || 500;
    const normalizedList = updatedLabs.map((l) => ({
      ...l,
      id: isValidUuid(l.id) ? l.id : makeUuid(),
      expiry_date: formatDateOnly(l.expiry_date),
    }));
    setLabs(normalizedList);
    localStorage.setItem("drn_saas_labs", JSON.stringify(normalizedList));

    if (changedLab) {
      const target =
        normalizedList.find(
          (l) =>
            l.username.toLowerCase() === changedLab.username.toLowerCase() ||
            l.lab_name.toLowerCase() === changedLab.lab_name.toLowerCase()
        ) || {
          ...changedLab,
          id: isValidUuid(changedLab.id) ? changedLab.id : makeUuid(),
          expiry_date: formatDateOnly(changedLab.expiry_date),
        };

      setEditingLab(target);
      syncActiveLabBrowserState(target, false, simpleLimit);

      const payload = buildLabDbPayload(target);
      const { data: savedRows, error } = await upsertLabsWithFallback([
        payload,
      ]);

      if (error) {
        flash(`Supabase save failed: ${error.message}`);
      } else if (savedRows && savedRows[0]) {
        const rowNorm = {
          ...normalizeLabRow(savedRows[0]),
          username: savedRows[0].username || target.username,
          password: savedRows[0].password || target.password,
          email: savedRows[0].email || target.email,
          plan: savedRows[0].plan || target.plan,
          billing_cycle: target.billing_cycle,
          expiry_date: formatDateOnly(
            savedRows[0].expiry_date || target.expiry_date
          ),
          monthly_limit: savedRows[0].monthly_limit ?? target.monthly_limit,
          extra_credits: savedRows[0].extra_credits ?? target.extra_credits,
          machine_interface_active:
            savedRows[0].machine_interface_active ??
            target.machine_interface_active,
          machine_interface_expiry:
            savedRows[0].machine_interface_expiry || target.machine_interface_expiry,
        };
        const finalList = normalizedList.map((l) =>
          l.id === target.id ? rowNorm : l
        );
        setLabs(finalList);
        localStorage.setItem("drn_saas_labs", JSON.stringify(finalList));
        syncActiveLabBrowserState(rowNorm, false, simpleLimit);
        flash(`Saved "${rowNorm.lab_name}" to Supabase cloud!`);
      }
    }
  };

  const handleSyncAllToCloud = async () => {
    setSyncingCloud(true);
    try {
      const rawLocal: any[] = JSON.parse(
        localStorage.getItem("drn_saas_labs") || "[]"
      );
      const sourceList = labs.length > 0 ? labs : rawLocal.map(normalizeLabRow);
      if (sourceList.length === 0) {
        flash("No labs to sync yet. Create a lab first.");
        return;
      }
      const payloads = sourceList.map(buildLabDbPayload);
      const { data, error } = await upsertLabsWithFallback(payloads);

      if (error) {
        flash(`Cloud sync failed: ${error.message}`);
        return;
      }
      const synced = (data || payloads).map(normalizeLabRow);
      setLabs(synced);
      localStorage.setItem("drn_saas_labs", JSON.stringify(synced));
      flash(`Synced ${synced.length} lab(s) to Supabase!`);
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleConfirmDeleteLab = async (labToDelete: LabClient) => {
    const remaining = labs.filter((l) => l.id !== labToDelete.id);
    setLabs(remaining);
    localStorage.setItem("drn_saas_labs", JSON.stringify(remaining));
    syncActiveLabBrowserState(labToDelete, true);

    if (labToDelete.id && isValidUuid(labToDelete.id)) {
      try {
        await supabase.from("labs").delete().eq("id", labToDelete.id);
      } catch {
        // Ignore network issue
      }
    }

    setEditingLab(null);
    setConfirmDeleteInModal(false);
    flash(`Removed lab "${labToDelete.lab_name}" permanently.`);
  };

  const logIncome = (
    labName: string,
    item: string,
    amount: number,
    mode = "Manual / UPI"
  ) => {
    if (amount <= 0) return;
    const entry: IncomeEntry = {
      id: `INC-${Date.now()}`,
      date: new Date().toISOString().split("T")[0],
      lab_name: labName,
      item,
      amount,
      mode,
    };
    const next = [entry, ...incomeLog];
    setIncomeLog(next);
    localStorage.setItem("drn_income_log", JSON.stringify(next));
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeLimit = Math.max(1, Number(config.simple_free_billing_limit) || 500);
    const nextConfig: MasterConfig = {
      ...config,
      simple_free_billing_limit: safeLimit,
    };

    try {
      const response = await fetch("/api/admin/save-platform-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(nextConfig),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result?.ok) {
        flash(`Settings save failed: ${result?.error || `Server returned ${response.status}`}`);
        return;
      }

      setConfig(nextConfig);
      localStorage.setItem("drn_master_config", JSON.stringify(nextConfig));
      localStorage.setItem("drn_simple_lab_billing_limit", String(safeLimit));
      flash(
        `Master settings saved and synced to all Trial/Simple labs. Global limit: ${safeLimit} billings.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown server error";
      flash(`Settings save failed: ${message}`);
    }
  };

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setConfig((prev) => ({
        ...prev,
        upi_qr_data_url: String(reader.result || ""),
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleCreateLab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newLab.lab_name.trim() ||
      !newLab.owner_name.trim() ||
      !newLab.phone.trim() ||
      !newLab.email.trim() ||
      !newLab.username.trim() ||
      !newLab.password.trim()
    ) {
      flash(
        "Please fill all 6 mandatory fields: Lab Name, Owner Name, Mobile Number, Gmail ID, Username & Password."
      );
      return;
    }

    const simpleLimit = Number(config.simple_free_billing_limit) || 500;
    const created: LabClient = {
      id: makeUuid(),
      lab_name: newLab.lab_name.trim(),
      owner_name: newLab.owner_name.trim(),
      username: newLab.username.trim(),
      password: newLab.password.trim(),
      phone: newLab.phone.trim(),
      email: newLab.email.trim(),
      city: newLab.city.trim(),
      plan: newLab.plan,
      billing_cycle:
        newLab.plan === "trial"
          ? "trial"
          : newLab.days >= 300
          ? "yearly"
          : "monthly",
      expiry_date: setDaysFromToday(Number(newLab.days) || 7),
      monthly_limit: newLab.plan === "pro" ? 999999 : simpleLimit,
      used_entries: 0,
      extra_credits: 0,
      machine_interface_active: false,
      created_at: new Date().toISOString(),
    };

    try {
      await fetch("/api/create-lab-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...created,
          plan_tier: created.plan === "pro" ? "pro" : "starter",
          status: "active",
          subscription_status: "active",
          is_active: true,
        }),
      });
    } catch {
      // Fallback handled by persistLabs below
    }

    const next = [created, ...labs];
    await persistLabs(next, created);
    setEditingLab(null);
    setNewLab({
      lab_name: "",
      owner_name: "",
      username: "",
      password: "",
      phone: "",
      email: "",
      city: "",
      plan: "trial",
      days: 7,
    });
    setActiveSection("clients");
  };

  const askConfirm = (
    title: string,
    message: string,
    confirmLabel: string,
    danger: boolean,
    onConfirm: () => Promise<void> | void
  ) => {
    setConfirmModal({
      open: true,
      title,
      message,
      confirmLabel,
      danger,
      onConfirm,
    });
  };

  const handleSetExactDays = async (lab: LabClient, daysCount: number) => {
    const safeDays = Math.max(0, Number(daysCount) || 0);
    const updated: LabClient = {
      ...lab,
      plan:
        safeDays === 0
          ? "inactive"
          : lab.plan === "inactive"
          ? "simple"
          : lab.plan,
      billing_cycle:
        safeDays >= 300
          ? "yearly"
          : safeDays >= 150
          ? "half_yearly"
          : safeDays >= 75
          ? "quarterly"
          : "monthly",
      expiry_date: setDaysFromToday(safeDays),
    };
    await persistLabs(
      labs.map((l) => (l.id === lab.id ? updated : l)),
      updated
    );
    flash(
      `Updated "${lab.lab_name}" validity to ${safeDays} day(s) (${updated.expiry_date}).`
    );
  };

  const triggerActivateSimple = (lab: LabClient, days = modalDurationDays) => {
    const simpleLimit = Number(config.simple_free_billing_limit) || 500;
    const price =
      days >= 300
        ? config.simple_yearly_price
        : days >= 150
        ? config.simple_half_yearly_price
        : days >= 75
        ? config.simple_quarterly_price
        : config.simple_monthly_price;
    askConfirm(
      "Activate Simple Plan",
      `Activate Simple Plan (${days} days, ${simpleLimit} free billings) for "${lab.lab_name}"?`,
      "Yes, Activate Simple",
      false,
      async () => {
        const updated: LabClient = {
          ...lab,
          plan: "simple",
          billing_cycle:
            days >= 300
              ? "yearly"
              : days >= 150
              ? "half_yearly"
              : days >= 75
              ? "quarterly"
              : "monthly",
          monthly_limit: simpleLimit,
          expiry_date: setDaysFromToday(days),
        };
        await persistLabs(
          labs.map((l) => (l.id === lab.id ? updated : l)),
          updated
        );
        logIncome(lab.lab_name, `Simple Plan (${days}d)`, price);
        flash(`Simple Plan activated for ${lab.lab_name} (${days} days).`);
      }
    );
  };

  const triggerCancelSimple = (lab: LabClient) => {
    askConfirm(
      "Cancel Simple Plan",
      `Cancel / deactivate the Simple Plan for "${lab.lab_name}"?`,
      "Yes, Cancel Plan",
      true,
      async () => {
        const updated: LabClient = { ...lab, plan: "inactive" };
        await persistLabs(
          labs.map((l) => (l.id === lab.id ? updated : l)),
          updated
        );
        flash(`Simple Plan cancelled for ${lab.lab_name}.`);
      }
    );
  };

  const triggerActivatePro = (lab: LabClient, days = modalDurationDays) => {
    const price =
      days >= 300
        ? config.pro_yearly_price
        : days >= 150
        ? config.pro_half_yearly_price
        : days >= 75
        ? config.pro_quarterly_price
        : config.pro_monthly_price;
    askConfirm(
      "Activate Pro Plan",
      `Activate Pro Lab Plan (${days} days from today) for "${lab.lab_name}"?`,
      "Yes, Activate Pro",
      false,
      async () => {
        const updated: LabClient = {
          ...lab,
          plan: "pro",
          billing_cycle:
            days >= 300
              ? "yearly"
              : days >= 150
              ? "half_yearly"
              : days >= 75
              ? "quarterly"
              : "monthly",
          monthly_limit: 999999,
          machine_interface_active: Boolean(lab.machine_interface_active),
    machine_interface_expiry: lab.machine_interface_expiry || undefined,
          expiry_date: setDaysFromToday(days),
        };
        await persistLabs(
          labs.map((l) => (l.id === lab.id ? updated : l)),
          updated
        );
        logIncome(lab.lab_name, `Pro Plan (${days}d)`, price);
        flash(
          `Pro Lab activated for ${lab.lab_name} (${days} days) — B2B unlocked. Machine Interface remains a separate add-on.`
        );
      }
    );
  };

  const triggerCancelPro = (lab: LabClient) => {
    askConfirm(
      "Cancel Pro Plan",
      `Cancel / deactivate the Pro Lab Plan for "${lab.lab_name}"?`,
      "Yes, Cancel Pro",
      true,
      async () => {
        const updated: LabClient = { ...lab, plan: "inactive" };
        await persistLabs(
          labs.map((l) => (l.id === lab.id ? updated : l)),
          updated
        );
        flash(`Pro Plan cancelled for ${lab.lab_name}.`);
      }
    );
  };

  const triggerAddCredits = (lab: LabClient, qty = modalCreditQty) => {
    const safeQty = Math.max(10, Number(qty) || config.credits_pack_size);
    askConfirm(
      "Activate Enrollment Credits",
      `Add +${safeQty} non-expiring enrollment credits to "${lab.lab_name}"?`,
      `Yes, Add +${safeQty} Credits`,
      false,
      async () => {
        const updated: LabClient = {
          ...lab,
          extra_credits: (lab.extra_credits || 0) + safeQty,
        };
        await persistLabs(
          labs.map((l) => (l.id === lab.id ? updated : l)),
          updated
        );
        logIncome(
          lab.lab_name,
          `Enrollment Credits (+${safeQty})`,
          config.credits_pack_price
        );
        flash(`Added +${safeQty} extra credits to ${lab.lab_name}.`);
      }
    );
  };

  const triggerResetCredits = (lab: LabClient) => {
    askConfirm(
      "Cancel / Reset Enrollment Credits",
      `Reset extra enrollment credits (currently ${
        lab.extra_credits || 0
      }) to 0 for "${lab.lab_name}"?`,
      "Yes, Reset Credits to 0",
      true,
      async () => {
        const updated: LabClient = { ...lab, extra_credits: 0 };
        await persistLabs(
          labs.map((l) => (l.id === lab.id ? updated : l)),
          updated
        );
        flash(`Reset extra credits to 0 for ${lab.lab_name}.`);
      }
    );
  };

  const triggerActivateMachine = (lab: LabClient) => {
    askConfirm(
      "Activate Machine Interfacing (1 Year)",
      `Activate Machine Interfacing (1 Year — up to 3 analyzers) for "${lab.lab_name}"?`,
      "Yes, Activate Interfacing",
      false,
      async () => {
        const updated: LabClient = {
          ...lab,
          machine_interface_active: true,
          machine_interface_expiry: addDays(lab.machine_interface_expiry, 365),
        };
        await persistLabs(
          labs.map((l) => (l.id === lab.id ? updated : l)),
          updated
        );
        logIncome(
          lab.lab_name,
          "Machine Interfacing (1 Year)",
          config.machine_yearly_price
        );
        flash(`Machine Interfacing unlocked for ${lab.lab_name}!`);
      }
    );
  };

  const triggerCancelMachine = (lab: LabClient) => {
    askConfirm(
      "Cancel / Lock Machine Interfacing",
      `Cancel & lock Machine Interfacing for "${lab.lab_name}"?`,
      "Yes, Cancel & Lock",
      true,
      async () => {
        const updated: LabClient = { ...lab, machine_interface_active: false };
        await persistLabs(
          labs.map((l) => (l.id === lab.id ? updated : l)),
          updated
        );
        flash(`Machine Interfacing locked for ${lab.lab_name}.`);
      }
    );
  };

  const handleApproveUtr = (req: UtrRequest) => {
    const targetLab =
      labs.find((l) => l.id === req.lab_id) ||
      labs.find(
        (l) =>
          l.lab_name.toLowerCase() === String(req.lab_name || "").toLowerCase()
      );
    if (!targetLab) {
      flash(
        `Could not find matching lab "${req.lab_name}" for UTR ${req.utr_number}.`
      );
      return;
    }

    const daysToGrant = Number(req.duration_days) || 365;
    const simpleLimit = Number(config.simple_free_billing_limit) || 500;

    askConfirm(
      "Agree & Approve UTR",
      `Agree & approve UTR "${req.utr_number}" (₹${req.amount}) and activate "${req.plan_label}" for "${targetLab.lab_name}"?`,
      "Agree & Approve",
      false,
      async () => {
        const updated: LabClient = { ...targetLab };
        if (req.category === "simple") {
          updated.plan = "simple";
          updated.billing_cycle = daysToGrant >= 300 ? "yearly" : "monthly";
          updated.monthly_limit = simpleLimit;
          updated.expiry_date = setDaysFromToday(daysToGrant);
        } else if (req.category === "pro") {
          updated.plan = "pro";
          updated.billing_cycle = daysToGrant >= 300 ? "yearly" : "monthly";
          updated.monthly_limit = 999999;
          updated.machine_interface_active = Boolean(targetLab.machine_interface_active);
          updated.expiry_date = setDaysFromToday(daysToGrant);
        } else if (req.category === "credits") {
          updated.extra_credits =
            (targetLab.extra_credits || 0) + (config.credits_pack_size || 100);
        } else if (req.category === "machine_interface") {
          updated.machine_interface_active = true;
          updated.machine_interface_expiry = addDays(
            targetLab.machine_interface_expiry,
            daysToGrant
          );
        }

        await persistLabs(
          labs.map((l) => (l.id === targetLab.id ? updated : l)),
          updated
        );
        logIncome(
          targetLab.lab_name,
          req.plan_label,
          req.amount,
          `UTR: ${req.utr_number}`
        );

        const remaining = utrQueue.filter((u) => u.id !== req.id);
        setUtrQueue(remaining);
        localStorage.setItem("drn_utr_requests", JSON.stringify(remaining));
        try {
          await supabase
            .from("payment_requests")
            .update({ status: "approved" })
            .eq("id", req.id);
        } catch {
          // Ignore offline update issue
        }

        flash(
          `Approved UTR ${req.utr_number} — ${targetLab.lab_name} is now active and unlocked!`
        );
      }
    );
  };

  const handleRejectUtr = (req: UtrRequest) => {
    askConfirm(
      "Reject UTR Request",
      `Reject UTR "${req.utr_number}" (₹${req.amount}) from "${req.lab_name}"?`,
      "Yes, Reject UTR",
      true,
      async () => {
        const remaining = utrQueue.filter((u) => u.id !== req.id);
        setUtrQueue(remaining);

        const allLocal = JSON.parse(
          localStorage.getItem("drn_utr_requests") || "[]"
        ).map((u: UtrRequest) =>
          u.id === req.id ? { ...u, status: "rejected" } : u
        );
        localStorage.setItem("drn_utr_requests", JSON.stringify(allLocal));

        try {
          await supabase
            .from("payment_requests")
            .update({ status: "rejected" })
            .eq("id", req.id);
        } catch {
          // Ignore offline update issue
        }

        flash(`Rejected UTR ${req.utr_number} for ${req.lab_name}.`);
      }
    );
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      flash("Password must be at least 8 characters.");
      return;
    }
    localStorage.setItem("drn_master_custom_password", newPassword);
    try {
      await supabase.auth.updateUser({ password: newPassword });
    } catch {
      // Env/local Master Admin login uses local/env password
    }
    setNewPassword("");
    flash("Master Admin password updated successfully.");
  };

  const handleStart2FASetup = () => {
    const secret = generateTotpSecret(16);
    const otpAuthUrl = `otpauth://totp/${encodeURIComponent(
      "DRN Digital Lab:MasterAdmin"
    )}?secret=${secret}&issuer=${encodeURIComponent("DRN Digital Lab")}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
      otpAuthUrl
    )}`;
    setMfaSecret(secret);
    setMfaQr(qrUrl);
    flash("Scan the QR code or enter the secret key in your Authenticator app.");
  };

  const handleConfirm2FASetup = () => {
    if (!mfaSecret || mfaVerifyCode.replace(/\D/g, "").length !== 6) {
      flash("Please enter a valid 6-digit code from your Authenticator app.");
      return;
    }
    localStorage.setItem("drn_master_2fa_secret", mfaSecret);
    localStorage.setItem("drn_master_2fa_enabled", "1");
    setMfaEnabled(true);
    setMfaQr("");
    setMfaVerifyCode("");
    flash("2FA Authenticator is now enabled for Master Admin!");
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore
    }
    sessionStorage.removeItem("drn_master_admin_auth");
    sessionStorage.removeItem("drn_master_session_active");
    sessionStorage.removeItem("drn_admin_pin_unlocked");
    document.cookie = "drn_role=; path=/; max-age=0; SameSite=Lax";
    window.location.assign("/");
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
        Verifying Master Admin login...
      </div>
    );
  }

  const nowMs = Date.now();
  const getDaysLeft = (lab: LabClient) => {
    const expMs = lab.expiry_date
      ? new Date(`${formatDateOnly(lab.expiry_date)}T23:59:59`).getTime()
      : 0;
    return expMs ? (expMs - nowMs) / (1000 * 60 * 60 * 24) : -1;
  };

  const totalRevenue = incomeLog.reduce(
    (sum, i) => sum + (Number(i.amount) || 0),
    0
  );
  const simpleLabsCount = labs.filter(
    (l) => l.plan === "simple" || l.plan === "trial"
  ).length;
  const proLabsCount = labs.filter((l) => l.plan === "pro").length;
  const machineActiveCount = labs.filter((l) => {
    if (!l.machine_interface_active) return false;
    if (!l.machine_interface_expiry) return true;
    const machineExpiry = new Date(
      `${formatDateOnly(l.machine_interface_expiry)}T23:59:59`
    ).getTime();
    return Number.isFinite(machineExpiry) && machineExpiry >= nowMs;
  }).length;
  const extraCreditActiveCount = labs.filter(
    (l) => (Number(l.extra_credits) || 0) > 0
  ).length;

  const activeLabsCount = labs.filter(
    (l) => l.plan !== "inactive" && getDaysLeft(l) >= 0
  ).length;
  const cancelledLabsCount = labs.filter(
    (l) => l.plan === "inactive" || getDaysLeft(l) < 0
  ).length;
  const monthlyRechargeCount = labs.filter((l) => {
    const cyc = l.billing_cycle || inferBillingCycle(l.expiry_date, l.plan);
    return l.plan !== "inactive" && (cyc === "monthly" || cyc === "quarterly");
  }).length;
  const yearlyRechargeCount = labs.filter((l) => {
    const cyc = l.billing_cycle || inferBillingCycle(l.expiry_date, l.plan);
    return l.plan !== "inactive" && (cyc === "yearly" || cyc === "half_yearly");
  }).length;

  const filteredLabs = labs.filter((l) => {
    const matchesQuery =
      l.lab_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (l.city || "").toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesQuery) return false;

    const daysLeft = getDaysLeft(l);
    if (statusFilter === "active") {
      return l.plan !== "inactive" && daysLeft > 15;
    }
    if (statusFilter === "expiring") {
      return l.plan !== "inactive" && daysLeft >= 0 && daysLeft <= 15;
    }
    if (statusFilter === "expired") {
      return l.plan === "inactive" || daysLeft < 0;
    }
    return true;
  });

  const planChartBars = [
    { label: "Total", value: labs.length, color: "#38bdf8" },
    { label: "Simple", value: simpleLabsCount, color: "#818cf8" },
    { label: "Pro", value: proLabsCount, color: "#2563eb" },
    { label: "Machine", value: machineActiveCount, color: "#10b981" },
    { label: "Credits", value: extraCreditActiveCount, color: "#f59e0b" },
    { label: "Monthly", value: monthlyRechargeCount, color: "#06b6d4" },
    { label: "Yearly", value: yearlyRechargeCount, color: "#a855f7" },
    { label: "Active", value: activeLabsCount, color: "#22c55e" },
    { label: "Cancelled", value: cancelledLabsCount, color: "#ef4444" },
  ];
  const maxPlanBar = Math.max(1, ...planChartBars.map((b) => b.value));

  const incomeBars = incomeLog
    .slice(0, 6)
    .reverse()
    .map((entry) => ({
      label: entry.date.slice(5),
      value: Number(entry.amount) || 0,
      title: `${entry.lab_name} — ${entry.item}`,
    }));
  const maxIncomeBar = Math.max(1, ...incomeBars.map((b) => b.value));

  return (
    <AdminPinGate>
      <div className="min-h-screen bg-slate-950 text-slate-100 pb-12">
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/95 backdrop-blur px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-wide text-sky-400 uppercase">
              DRN DIGITAL LAB — MASTER ADMIN
            </h1>
            <p className="text-xs text-slate-400">
              SaaS Subscriptions, UPI/QR Billing &amp; Machine Interfacing Control
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSection("add_lab")}
              style={
                activeSection === "add_lab"
                  ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                  : BLUE_BLACK_RADIANT_STYLE
              }
              className="rounded-xl px-3.5 py-2 text-xs font-black uppercase text-white transition"
            >
              + Add New Lab
            </button>

            <button
              type="button"
              onClick={() => setActiveSection("clients")}
              style={
                activeSection === "clients"
                  ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                  : BLUE_BLACK_RADIANT_STYLE
              }
              className="rounded-xl px-3.5 py-2 text-xs font-black uppercase text-white transition"
            >
              Client Laboratories ({labs.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveSection("utr")}
              style={
                utrQueue.length > 0
                  ? RED_BLACK_RADIANT_BTN_STYLE
                  : activeSection === "utr"
                  ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                  : BLUE_BLACK_RADIANT_STYLE
              }
              className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black uppercase text-white transition"
            >
              <span>Pending UTR</span>
              <span className="rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-black text-amber-300 border border-amber-400/50">
                {utrQueue.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection("overview")}
              style={
                activeSection === "overview"
                  ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                  : BLUE_BLACK_RADIANT_STYLE
              }
              className="rounded-xl px-3 py-2 text-xs font-bold uppercase text-white transition"
            >
              Overview
            </button>

            <button
              type="button"
              onClick={handleSyncAllToCloud}
              disabled={syncingCloud}
              style={BLUE_BLACK_RADIANT_STYLE}
              className="rounded-xl px-3 py-2 text-xs font-bold text-white transition disabled:opacity-50"
            >
              {syncingCloud ? "Syncing..." : "☁ Sync Cloud"}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              style={BLUE_BLACK_RADIANT_STYLE}
              className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition"
              title="Master Settings"
            >
              <span className="text-red-400 text-base leading-none">⚙</span>
              <span>SETTINGS</span>
            </button>
          </div>
        </header>

        {statusMsg && (
          <div className="mx-auto max-w-7xl px-4 sm:px-8 mt-4">
            <div className="rounded-xl border border-blue-500/40 bg-blue-950/70 px-4 py-3 text-xs font-semibold text-blue-200">
              {statusMsg}
            </div>
          </div>
        )}

        <main className="mx-auto max-w-7xl px-4 sm:px-8 mt-6 space-y-6">
          {activeSection === "overview" && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setActiveSection("clients");
                  }}
                  className="text-left rounded-2xl border border-sky-500/40 bg-slate-900 p-4 hover:border-sky-400 transition"
                >
                  <p className="text-[11px] text-sky-300 font-bold uppercase">
                    Total Labs
                  </p>
                  <p className="mt-1 text-2xl font-black text-white">
                    {labs.length}
                  </p>
                </button>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <p className="text-[11px] text-indigo-300 font-bold uppercase">
                    Simple Labs
                  </p>
                  <p className="mt-1 text-2xl font-black text-indigo-300">
                    {simpleLabsCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <p className="text-[11px] text-sky-400 font-bold uppercase">
                    Pro Labs
                  </p>
                  <p className="mt-1 text-2xl font-black text-sky-400">
                    {proLabsCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <p className="text-[11px] text-emerald-400 font-bold uppercase">
                    Machine Active
                  </p>
                  <p className="mt-1 text-2xl font-black text-emerald-400">
                    {machineActiveCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <p className="text-[11px] text-cyan-300 font-bold uppercase">
                    Extra Credit Active
                  </p>
                  <p className="mt-1 text-2xl font-black text-cyan-300">
                    {extraCreditActiveCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <p className="text-[11px] text-amber-400 font-bold uppercase">
                    Total Income
                  </p>
                  <p className="mt-1 text-2xl font-black text-amber-400">
                    ₹{totalRevenue.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
                  <p className="text-[11px] text-slate-400 uppercase">
                    Monthly Recharge Labs
                  </p>
                  <p className="mt-1 text-xl font-black text-cyan-300">
                    {monthlyRechargeCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
                  <p className="text-[11px] text-slate-400 uppercase">
                    Yearly Recharge Labs
                  </p>
                  <p className="mt-1 text-xl font-black text-purple-300">
                    {yearlyRechargeCount}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("active");
                    setActiveSection("clients");
                  }}
                  className="text-left rounded-2xl border border-slate-800 bg-slate-900/90 p-4 hover:border-emerald-500/50 transition"
                >
                  <p className="text-[11px] text-slate-400 uppercase">
                    Active Labs
                  </p>
                  <p className="mt-1 text-xl font-black text-emerald-400">
                    {activeLabsCount}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("expired");
                    setActiveSection("clients");
                  }}
                  className="text-left rounded-2xl border border-slate-800 bg-slate-900/90 p-4 hover:border-red-500/50 transition"
                >
                  <p className="text-[11px] text-slate-400 uppercase">
                    Cancelled Labs
                  </p>
                  <p className="mt-1 text-xl font-black text-red-400">
                    {cancelledLabsCount}
                  </p>
                </button>
              </div>

              <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-black uppercase tracking-wider text-sky-400">
                      Lab Plans &amp; Status Graph
                    </h2>
                    <span className="text-[11px] text-slate-400">
                      Simple Limit: {config.simple_free_billing_limit} billings
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-2 h-[170px] pt-6 pb-2 border-b border-slate-800 overflow-x-auto">
                    {planChartBars.map((bar) => {
                      const barPx =
                        bar.value === 0
                          ? 6
                          : Math.max(
                              20,
                              Math.round((bar.value / maxPlanBar) * 125)
                            );
                      return (
                        <div
                          key={bar.label}
                          className="flex-1 min-w-[44px] flex flex-col items-center justify-end gap-1"
                        >
                          <span className="text-[11px] font-bold text-slate-200">
                            {bar.value}
                          </span>
                          <div
                            className="w-7 rounded-t-md transition-all"
                            style={{
                              height: `${barPx}px`,
                              backgroundColor: bar.color,
                            }}
                          />
                          <span className="text-[10px] text-slate-400 truncate w-full text-center">
                            {bar.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-black uppercase tracking-wider text-amber-400">
                      Income Trend Graph
                    </h2>
                    <span className="text-[11px] text-slate-400">
                      Total: ₹{totalRevenue.toLocaleString("en-IN")}
                    </span>
                  </div>
                  {incomeBars.length === 0 ? (
                    <div className="h-[170px] flex items-center justify-center text-xs text-slate-500">
                      No income entries yet. Approve UTR or activate plans to see
                      trend.
                    </div>
                  ) : (
                    <div className="flex items-end justify-between gap-3 h-[170px] pt-6 pb-2 border-b border-slate-800 overflow-x-auto">
                      {incomeBars.map((bar, idx) => {
                        const barPx =
                          bar.value === 0
                            ? 6
                            : Math.max(
                                24,
                                Math.round((bar.value / maxIncomeBar) * 125)
                              );
                        return (
                          <div
                            key={`${bar.label}-${idx}`}
                            title={bar.title}
                            className="flex-1 min-w-[54px] max-w-[90px] flex flex-col items-center justify-end gap-1"
                          >
                            <span className="text-[11px] font-bold text-emerald-300">
                              ₹{bar.value}
                            </span>
                            <div
                              className="w-10 rounded-t-md bg-gradient-to-t from-emerald-600 to-sky-400 transition-all"
                              style={{ height: `${barPx}px` }}
                            />
                            <span className="text-[10px] text-slate-400">
                              {bar.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </>
          )}

          {activeSection === "utr" && (
            <section className="rounded-2xl border border-amber-500/40 bg-amber-950/20 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-black uppercase tracking-wider text-amber-300">
                  Pending UTR Recharge Approvals ({utrQueue.length})
                </h2>
                <span className="text-[11px] text-amber-200/80">
                  Client UTR requests from /lab appear here for approval
                </span>
              </div>
              {utrQueue.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No pending UTR recharge requests right now.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {utrQueue.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">
                          {req.lab_name}{" "}
                          <span className="ml-2 rounded bg-sky-500/20 px-2 py-0.5 text-xs text-sky-300">
                            {req.plan_label}
                          </span>
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Amount:{" "}
                          <strong className="text-emerald-400">
                            ₹{req.amount}
                          </strong>{" "}
                          • UTR:{" "}
                          <strong className="text-amber-300">
                            {req.utr_number}
                          </strong>
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproveUtr(req)}
                          style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                          className="rounded-xl px-4 py-2 text-xs font-bold uppercase text-white"
                        >
                          Agree / Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectUtr(req)}
                          style={RED_BLACK_RADIANT_BTN_STYLE}
                          className="rounded-xl px-3.5 py-2 text-xs font-bold uppercase text-white"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeSection === "add_lab" && (
            <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="text-sm font-black uppercase tracking-wider text-sky-400 mb-4">
                + Add New Client Laboratory
              </h2>
              <form
                onSubmit={handleCreateLab}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Lab Name *"
                  value={newLab.lab_name}
                  onChange={(e) =>
                    setNewLab({ ...newLab, lab_name: e.target.value })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Owner Name *"
                  value={newLab.owner_name}
                  onChange={(e) =>
                    setNewLab({ ...newLab, owner_name: e.target.value })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Mobile Number * (for OTP)"
                  value={newLab.phone}
                  onChange={(e) =>
                    setNewLab({ ...newLab, phone: e.target.value })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
                />
                <input
                  type="email"
                  required
                  placeholder="Gmail ID * (for OTP)"
                  value={newLab.email}
                  onChange={(e) =>
                    setNewLab({ ...newLab, email: e.target.value })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Create Username *"
                  value={newLab.username}
                  onChange={(e) =>
                    setNewLab({ ...newLab, username: e.target.value })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Create Password *"
                  value={newLab.password}
                  onChange={(e) =>
                    setNewLab({ ...newLab, password: e.target.value })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="City / Place (Optional)"
                  value={newLab.city}
                  onChange={(e) =>
                    setNewLab({ ...newLab, city: e.target.value })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
                />
                <div className="flex gap-2">
                  <select
                    value={newLab.plan}
                    onChange={(e) =>
                      setNewLab({
                        ...newLab,
                        plan: e.target.value as "trial" | "simple" | "pro",
                        days: e.target.value === "trial" ? 7 : 365,
                      })
                    }
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
                  >
                    <option value="trial">7-Day Free Trial</option>
                    <option value="simple">Simple Plan</option>
                    <option value="pro">Pro Lab Plan</option>
                  </select>
                  <button
                    type="submit"
                    style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                    className="rounded-xl px-4 py-2.5 text-xs font-bold uppercase text-white whitespace-nowrap"
                  >
                    Create
                  </button>
                </div>
              </form>
            </section>
          )}

          {(activeSection === "clients" || activeSection === "overview") && (
            <section className="space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-black uppercase tracking-wider text-white mr-2">
                      Client Laboratories ({filteredLabs.length})
                    </h2>
                    {(["all", "active", "expiring", "expired"] as const).map(
                      (tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setStatusFilter(tab)}
                          style={
                            statusFilter === tab
                              ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                              : BLUE_BLACK_RADIANT_STYLE
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase text-white ${
                            statusFilter === tab
                              ? ""
                              : "opacity-75 hover:opacity-100"
                          }`}
                        >
                          {tab === "all"
                            ? "All"
                            : tab === "expiring"
                            ? "Expiring Soon"
                            : tab}
                        </button>
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Search lab name, username, city..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full sm:w-72 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-white"
                  />
                </div>

                {filteredLabs.length === 0 ? (
                  <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-xs text-slate-400">
                    No laboratories found for this filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredLabs.map((lab) => {
                      const isRevealed = Boolean(revealedLabIds[lab.id]);
                      return (
                        <div
                          key={lab.id}
                          className="rounded-2xl border border-slate-800 bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-black text-white">
                                {lab.lab_name}
                              </h3>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  lab.plan === "pro"
                                    ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                                    : lab.plan === "simple"
                                    ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40"
                                    : lab.plan === "trial"
                                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                    : "bg-red-500/20 text-red-300 border border-red-500/40"
                                }`}
                              >
                                {String(lab.plan || "starter").toUpperCase()}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  lab.machine_interface_active &&
                                  (!lab.machine_interface_expiry ||
                                    new Date(`${formatDateOnly(lab.machine_interface_expiry)}T23:59:59`).getTime() >= nowMs)
                                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                    : "bg-slate-800 text-slate-400"
                                }`}
                              >
                                {lab.machine_interface_active &&
                                (!lab.machine_interface_expiry ||
                                  new Date(`${formatDateOnly(lab.machine_interface_expiry)}T23:59:59`).getTime() >= nowMs)
                                  ? "MACHINE INTERFACE: ACTIVE"
                                  : "MACHINE INTERFACE: LOCKED"}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span>
                                User:{" "}
                                <strong className="text-slate-200">
                                  {lab.username}
                                </strong>
                              </span>
                              <span>
                                • Pass:{" "}
                                <strong className="text-slate-200 font-mono">
                                  {isRevealed ? lab.password : "••••••••"}
                                </strong>
                                <button
                                  type="button"
                                  onClick={() => toggleRevealLabPassword(lab.id)}
                                  className="ml-1.5 text-[10px] text-sky-400 hover:underline"
                                >
                                  {isRevealed ? "Hide" : "Show"}
                                </button>
                              </span>
                              {lab.phone ? (
                                <span>• Mobile: {lab.phone}</span>
                              ) : null}
                              {lab.email ? (
                                <span>• Gmail: {lab.email}</span>
                              ) : null}
                              {lab.city ? <span>• {lab.city}</span> : null}
                              <span>
                                • Valid Till:{" "}
                                <strong className="text-sky-300">
                                  {formatDateOnly(lab.expiry_date)}
                                </strong>
                              </span>
                              <span>
                                • Extra Credits:{" "}
                                <strong className="text-amber-300">
                                  {lab.extra_credits || 0}
                                </strong>
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingLab({
                                ...lab,
                                expiry_date: formatDateOnly(lab.expiry_date),
                              });
                              setModalDurationDays(365);
                              setModalCreditQty(config.credits_pack_size || 100);
                              setConfirmDeleteInModal(false);
                              setRevealModalPassword(false);
                            }}
                            style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                            className="rounded-xl px-4 py-2 text-xs font-bold uppercase text-white"
                          >
                            ✎ Edit &amp; Plans
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-black uppercase tracking-wider text-amber-400">
                    Recent Activations &amp; Income Log ({incomeLog.length})
                  </h2>
                  {incomeLog.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIncomeLog([]);
                        localStorage.removeItem("drn_income_log");
                        flash("Cleared local income log.");
                      }}
                      style={BLUE_BLACK_RADIANT_STYLE}
                      className="rounded-lg px-3 py-1 text-[11px] font-bold text-white"
                    >
                      Clear Log
                    </button>
                  )}
                </div>

                {incomeLog.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No plan or add-on activations recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-800 text-xs">
                    {incomeLog.slice(0, 15).map((entry) => (
                      <div
                        key={entry.id}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <strong className="text-white">
                            {entry.lab_name}
                          </strong>{" "}
                          <span className="text-slate-400">
                            • {entry.item}
                          </span>{" "}
                          <span className="text-[11px] text-sky-400">
                            ({entry.mode})
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-slate-400">{entry.date}</span>
                          <strong className="text-emerald-400">
                            ₹{Number(entry.amount || 0).toLocaleString("en-IN")}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </main>

        {/* Edit Lab Modal, Confirm Modal & Settings Modal remain unchanged from your working version */}
        {editingLab && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-6 overflow-y-auto">
            <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-black uppercase text-sky-400">
                    Client Lab Details &amp; Pack Controls
                  </h3>
                  <p className="text-xs text-slate-400">
                    Active Pack:{" "}
                    <strong className="text-emerald-300 uppercase">
                      {editingLab.plan}
                    </strong>{" "}
                    • Valid Till:{" "}
                    <strong className="text-sky-300">
                      {formatDateOnly(editingLab.expiry_date)}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLab(null);
                    setConfirmDeleteInModal(false);
                  }}
                  style={BLUE_BLACK_RADIANT_STYLE}
                  className="rounded-lg px-3 py-1 text-xs font-bold text-white"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!editingLab.lab_name.trim() || !editingLab.username.trim()) {
                    return;
                  }
                  const updated: LabClient = {
                    ...editingLab,
                    lab_name: editingLab.lab_name.trim(),
                    owner_name: (editingLab.owner_name || "").trim(),
                    phone: (editingLab.phone || "").trim(),
                    email: (editingLab.email || "").trim(),
                    username: editingLab.username.trim(),
                    password: editingLab.password.trim(),
                    expiry_date: formatDateOnly(editingLab.expiry_date),
                  };
                  await persistLabs(
                    labs.map((l) => (l.id === updated.id ? updated : l)),
                    updated
                  );
                  setEditingLab(null);
                  setConfirmDeleteInModal(false);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Lab Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={editingLab.lab_name}
                      onChange={(e) =>
                        setEditingLab({
                          ...editingLab,
                          lab_name: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Owner Name
                    </label>
                    <input
                      type="text"
                      value={editingLab.owner_name || ""}
                      onChange={(e) =>
                        setEditingLab({
                          ...editingLab,
                          owner_name: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Mobile Number (OTP)
                    </label>
                    <input
                      type="text"
                      value={editingLab.phone || ""}
                      onChange={(e) =>
                        setEditingLab({ ...editingLab, phone: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Gmail ID (OTP)
                    </label>
                    <input
                      type="email"
                      value={editingLab.email || ""}
                      onChange={(e) =>
                        setEditingLab({ ...editingLab, email: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      Username *
                    </label>
                    <input
                      type="text"
                      required
                      value={editingLab.username}
                      onChange={(e) =>
                        setEditingLab({
                          ...editingLab,
                          username: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-bold text-slate-300">
                        Password *
                      </label>
                      <button
                        type="button"
                        onClick={() => setRevealModalPassword((prev) => !prev)}
                        className="text-[10px] text-sky-400 hover:underline"
                      >
                        {revealModalPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <input
                      type={revealModalPassword ? "text" : "password"}
                      required
                      value={editingLab.password}
                      onChange={(e) =>
                        setEditingLab({
                          ...editingLab,
                          password: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase text-sky-300">
                      Plan, Credits &amp; Machine Interfacing Controls
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={modalDurationDays}
                        onChange={(e) =>
                          setModalDurationDays(Number(e.target.value))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
                      >
                        <option value={7}>7 Days Trial</option>
                        <option value={30}>1 Month (30d)</option>
                        <option value={90}>3 Months (90d)</option>
                        <option value={180}>6 Months (180d)</option>
                        <option value={365}>1 Year (365d)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          void handleSetExactDays(editingLab, modalDurationDays)
                        }
                        style={BLUE_BLACK_RADIANT_STYLE}
                        className="rounded-lg px-3 py-1 text-xs font-bold text-white"
                      >
                        Set {modalDurationDays}d Now
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-sky-300 uppercase">
                          1. Simple Plan
                        </p>
                        {editingLab.plan === "simple" && (
                          <span className="rounded bg-blue-500/20 border border-blue-400/50 px-1.5 py-0.5 text-[10px] font-bold text-blue-200">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        ₹{config.simple_monthly_price}/mo • ₹
                        {config.simple_yearly_price}/yr •{" "}
                        {config.simple_free_billing_limit} free bills
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            triggerActivateSimple(editingLab, modalDurationDays)
                          }
                          style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                          className="flex-1 rounded-lg py-1.5 text-[11px] font-bold uppercase text-white"
                        >
                          Activate
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerCancelSimple(editingLab)}
                          style={RED_BLACK_RADIANT_BTN_STYLE}
                          className="flex-1 rounded-lg py-1.5 text-[11px] font-bold uppercase text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-sky-300 uppercase">
                          2. Pro Lab Plan
                        </p>
                        {editingLab.plan === "pro" && (
                          <span className="rounded bg-blue-500/20 border border-blue-400/50 px-1.5 py-0.5 text-[10px] font-bold text-blue-200">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        ₹{config.pro_monthly_price}/mo • ₹
                        {config.pro_yearly_price}/yr
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            triggerActivatePro(editingLab, modalDurationDays)
                          }
                          style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                          className="flex-1 rounded-lg py-1.5 text-[11px] font-bold uppercase text-white"
                        >
                          Activate
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerCancelPro(editingLab)}
                          style={RED_BLACK_RADIANT_BTN_STYLE}
                          className="flex-1 rounded-lg py-1.5 text-[11px] font-bold uppercase text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-sky-300 uppercase">
                            3. Enrollment Credits
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Bal: {editingLab.extra_credits || 0} entries
                          </p>
                        </div>
                        <input
                          type="number"
                          min={10}
                          step={10}
                          value={modalCreditQty}
                          onChange={(e) =>
                            setModalCreditQty(Number(e.target.value))
                          }
                          className="w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white text-right"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            triggerAddCredits(editingLab, modalCreditQty)
                          }
                          style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                          className="flex-1 rounded-lg py-1.5 text-[11px] font-bold uppercase text-white"
                        >
                          Activate +{modalCreditQty}
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerResetCredits(editingLab)}
                          style={RED_BLACK_RADIANT_BTN_STYLE}
                          className="flex-1 rounded-lg py-1.5 text-[11px] font-bold uppercase text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-sky-300 uppercase">
                          4. Machine Interface
                        </p>
                        {editingLab.machine_interface_active && (
                          <span className="rounded bg-blue-500/20 border border-blue-400/50 px-1.5 py-0.5 text-[10px] font-bold text-blue-200">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        ₹{config.machine_yearly_price}/yr (Up to 3 Analyzers)
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => triggerActivateMachine(editingLab)}
                          style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                          className="flex-1 rounded-lg py-1.5 text-[11px] font-bold uppercase text-white"
                        >
                          Activate
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerCancelMachine(editingLab)}
                          style={RED_BLACK_RADIANT_BTN_STYLE}
                          className="flex-1 rounded-lg py-1.5 text-[11px] font-bold uppercase text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
                  {!confirmDeleteInModal ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteInModal(true)}
                      style={RED_BLACK_RADIANT_BTN_STYLE}
                      className="rounded-xl px-4 py-2 text-xs font-bold uppercase text-white"
                    >
                      🗑 Remove Lab
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleConfirmDeleteLab(editingLab)}
                      style={RED_BLACK_RADIANT_BTN_STYLE}
                      className="rounded-xl px-4 py-2 text-xs font-bold uppercase text-white"
                    >
                      Confirm &amp; Delete Lab
                    </button>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLab(null);
                        setConfirmDeleteInModal(false);
                      }}
                      style={BLUE_BLACK_RADIANT_STYLE}
                      className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                      className="rounded-xl px-4 py-2 text-xs font-bold uppercase text-white"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {confirmModal.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
              <h3 className="text-base font-black uppercase text-white">
                {confirmModal.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {confirmModal.message}
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setConfirmModal((prev) => ({ ...prev, open: false }))
                  }
                  style={BLUE_BLACK_RADIANT_STYLE}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                >
                  No, Go Back
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const fn = confirmModal.onConfirm;
                    setConfirmModal((prev) => ({ ...prev, open: false }));
                    await fn();
                  }}
                  style={
                    confirmModal.danger
                      ? RED_BLACK_RADIANT_BTN_STYLE
                      : BLUE_BLACK_RADIANT_ACTIVE_STYLE
                  }
                  className="rounded-xl px-4 py-2 text-xs font-bold uppercase text-white"
                >
                  {confirmModal.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}

        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
            <div className="w-full max-w-3xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-base font-black uppercase text-sky-400">
                  <span className="text-red-500 mr-1.5">⚙</span>Master Admin
                  Settings
                </h3>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  style={BLUE_BLACK_RADIANT_STYLE}
                  className="rounded-lg px-3 py-1 text-xs font-bold text-white"
                >
                  ✕ CLOSE
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
                <button
                  type="button"
                  onClick={() => setSettingsTab("upi_pricing")}
                  style={
                    settingsTab === "upi_pricing"
                      ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                      : BLUE_BLACK_RADIANT_STYLE
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold text-white ${
                    settingsTab === "upi_pricing"
                      ? ""
                      : "opacity-75 hover:opacity-100"
                  }`}
                >
                  UPI ID, QR &amp; Plan Pricing
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab("security")}
                  style={
                    settingsTab === "security"
                      ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                      : BLUE_BLACK_RADIANT_STYLE
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold text-white ${
                    settingsTab === "security"
                      ? ""
                      : "opacity-75 hover:opacity-100"
                  }`}
                >
                  Password &amp; 2FA Security
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab("backup")}
                  style={
                    settingsTab === "backup"
                      ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                      : BLUE_BLACK_RADIANT_STYLE
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold text-white ${
                    settingsTab === "backup"
                      ? ""
                      : "opacity-75 hover:opacity-100"
                  }`}
                >
                  Backup &amp; Logout
                </button>
              </div>

              {settingsTab === "upi_pricing" && (
                <form onSubmit={handleSaveConfig} className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Master UPI ID (Shown to Clients)
                      </label>
                      <input
                        type="text"
                        value={config.upi_id}
                        onChange={(e) =>
                          setConfig({ ...config, upi_id: e.target.value })
                        }
                        placeholder="yourname@okaxis"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Upload Payment QR Code Image
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleQrUpload}
                        className="w-full text-xs text-slate-300"
                      />
                    </div>
                  </div>

                  {config.upi_qr_data_url && (
                    <div className="flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-950 p-3">
                      <img
                        src={config.upi_qr_data_url}
                        alt="Master UPI QR"
                        className="h-24 w-24 rounded-lg object-contain bg-white p-1"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConfig({ ...config, upi_qr_data_url: "" })
                        }
                        style={RED_BLACK_RADIANT_BTN_STYLE}
                        className="rounded-lg px-3 py-1.5 text-xs text-white"
                      >
                        Remove QR Image
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5 space-y-2.5">
                      <p className="text-xs font-black uppercase text-indigo-300 border-b border-slate-800 pb-1.5">
                        Simple Lab
                      </p>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Monthly (₹)
                        </label>
                        <input
                          type="number"
                          value={config.simple_monthly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              simple_monthly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Quarterly (₹)
                        </label>
                        <input
                          type="number"
                          value={config.simple_quarterly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              simple_quarterly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          6 Months (₹)
                        </label>
                        <input
                          type="number"
                          value={config.simple_half_yearly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              simple_half_yearly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          1 Year (₹)
                        </label>
                        <input
                          type="number"
                          value={config.simple_yearly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              simple_yearly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5 space-y-2.5">
                      <p className="text-xs font-black uppercase text-sky-400 border-b border-slate-800 pb-1.5">
                        Pro Lab
                      </p>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Monthly (₹)
                        </label>
                        <input
                          type="number"
                          value={config.pro_monthly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              pro_monthly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Quarterly (₹)
                        </label>
                        <input
                          type="number"
                          value={config.pro_quarterly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              pro_quarterly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          6 Months (₹)
                        </label>
                        <input
                          type="number"
                          value={config.pro_half_yearly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              pro_half_yearly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          1 Year (₹)
                        </label>
                        <input
                          type="number"
                          value={config.pro_yearly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              pro_yearly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5 space-y-2.5">
                      <p className="text-xs font-black uppercase text-emerald-400 border-b border-slate-800 pb-1.5">
                        Credit &amp; Interface
                      </p>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Credits Pack Price (₹)
                        </label>
                        <input
                          type="number"
                          value={config.credits_pack_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              credits_pack_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-sky-400 mb-1 font-bold">
                          Machine Interface Yearly (₹)
                        </label>
                        <input
                          type="number"
                          value={config.machine_yearly_price}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              machine_yearly_price: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-sky-500/40 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-amber-300 mb-1 font-bold">
                          Simple Lab Credit Limit (Free Bills)
                        </label>
                        <input
                          type="number"
                          min={50}
                          step={50}
                          value={config.simple_free_billing_limit}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              simple_free_billing_limit: Number(e.target.value),
                            })
                          }
                          placeholder="300 / 400 / 500"
                          className="w-full rounded-lg border border-amber-500/40 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                    className="w-full rounded-xl py-2.5 text-xs font-bold uppercase text-white"
                  >
                    Save UPI &amp; Pricing Settings
                  </button>
                </form>
              )}

              {settingsTab === "security" && (
                <div className="mt-4 space-y-5">
                  <form onSubmit={handlePasswordChange} className="space-y-2">
                    <label className="block text-xs font-bold text-slate-300">
                      Change Master Admin Password
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        placeholder="New password (min 8 chars)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="submit"
                        style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                        className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                      >
                        Update
                      </button>
                    </div>
                  </form>

                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-sky-400">
                        Two-Factor Authentication (Authenticator App)
                      </p>
                      {mfaEnabled && (
                        <span className="rounded-full bg-blue-950 border border-blue-500 px-2.5 py-0.5 text-[10px] font-bold text-blue-200">
                          2FA ENABLED
                        </span>
                      )}
                    </div>

                    {!mfaQr ? (
                      <button
                        type="button"
                        onClick={handleStart2FASetup}
                        style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                        className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                      >
                        Setup / Enable 2FA QR
                      </button>
                    ) : (
                      <div className="space-y-3">
                        <img
                          src={mfaQr}
                          alt="2FA QR"
                          className="h-36 w-36 rounded-lg bg-white p-2 object-contain"
                        />
                        <p className="text-[11px] text-slate-300 font-mono">
                          Manual Key: <strong>{mfaSecret}</strong>
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="Enter 6-digit code"
                            value={mfaVerifyCode}
                            onChange={(e) =>
                              setMfaVerifyCode(
                                e.target.value.replace(/\D/g, "")
                              )
                            }
                            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={handleConfirm2FASetup}
                            style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                            className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                          >
                            Verify 2FA
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {settingsTab === "backup" && (
                <div className="mt-4 space-y-4">
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob(
                        [
                          JSON.stringify(
                            {
                              labs,
                              incomeLog,
                              config,
                              exportedAt: new Date().toISOString(),
                            },
                            null,
                            2
                          ),
                        ],
                        { type: "application/json" }
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `DRN-Master-Backup-${
                        new Date().toISOString().split("T")[0]
                      }.json`;
                      a.click();
                    }}
                    style={BLUE_BLACK_RADIANT_STYLE}
                    className="w-full rounded-xl py-2.5 text-xs font-bold uppercase text-white"
                  >
                    Download Full Master Backup (JSON)
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    style={RED_BLACK_RADIANT_BTN_STYLE}
                    className="w-full rounded-xl py-2.5 text-xs font-bold uppercase text-white"
                  >
                    Logout from Master Admin
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminPinGate>
  );
}