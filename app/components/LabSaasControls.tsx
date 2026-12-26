"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  dispatchAccountOtp,
  maskContactTarget,
  verifyAccountOtp,
} from "@/lib/LabPlanGuard";

export interface LabSaasControlsProps {
  onAnalyzerReadings?: (readings: Record<string, string>) => void;
  planTier?: string;
  hideHeaderActions?: boolean;
}

interface TrackedDeviceSession {
  deviceId: string;
  label: string;
  kind: "computer" | "mobile";
  lastActiveAt: string;
}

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

const PARAMETER_ALIASES: Record<string, string[]> = {
  GLU: ["glu", "glucose", "fbs", "rbs", "ppbs", "blood sugar", "sugar"],
  HGB: ["hgb", "hb", "hemoglobin"],
  WBC: ["wbc", "tlc", "total leucocyte", "leukocyte"],
  PLT: ["plt", "platelet", "platelets"],
  RBC: ["rbc", "red blood"],
  HCT: ["hct", "pcv", "hematocrit"],
  CREA: ["crea", "creatinine", "creat"],
  UREA: ["urea", "bun", "blood urea"],
  URIC: ["uric", "uric acid", "ua"],
  SGOT: ["sgot", "ast"],
  SGPT: ["sgpt", "alt"],
  ALP: ["alp", "alkaline phosphatase"],
  BIL_T: ["bil_t", "tbil", "total bilirubin", "bilirubin"],
  CHOL: ["chol", "cholesterol", "total cholesterol"],
  TG: ["tg", "triglycerides", "trigl"],
  HDL: ["hdl"],
  LDL: ["ldl"],
  TSH: ["tsh"],
  T3: ["t3"],
  T4: ["t4"],
};

function formatOtpBanner(infoText: string, code: string): string {
  if (process.env.NODE_ENV === "development") {
    return `${infoText} (Dev OTP: ${code})`;
  }
  return infoText;
}

function isTrialLab(labObj: any, planRaw?: string): boolean {
  if (!labObj && !planRaw) return false;
  const p = String(planRaw || labObj?.plan || labObj?.plan_tier || "").toLowerCase();
  const s = String(labObj?.status || labObj?.subscription_status || "").toLowerCase();
  return (
    Boolean(labObj?.is_trial) ||
    p.includes("trial") ||
    s.includes("trial") ||
    Number(labObj?.trial_days || 0) > 0
  );
}

function extractRegisteredMobile(labObj: any): string {
  if (!labObj || typeof labObj !== "object") return "";
  const candidates = [
    labObj.otp_mobile,
    labObj.mobile_otp,
    labObj.mobile_number,
    labObj.registered_mobile,
    labObj.phone,
    labObj.mobile,
  ];
  for (const val of candidates) {
    const clean = String(val ?? "").trim();
    if (clean) return clean;
  }
  return "";
}

function extractRegisteredEmail(labObj: any): string {
  if (!labObj || typeof labObj !== "object") return "";
  const loginUser = String(labObj.username ?? "").trim().toLowerCase();
  const candidates = [
    labObj.otp_email,
    labObj.gmail_otp,
    labObj.gmail_id,
    labObj.registered_email,
    labObj.email,
    labObj.gmail,
  ];
  for (const val of candidates) {
    const clean = String(val ?? "").trim();
    if (!clean) continue;
    if (
      clean.toLowerCase() === loginUser &&
      (labObj.otp_email || labObj.gmail_id || labObj.registered_email)
    ) {
      continue;
    }
    return clean;
  }
  return "";
}

function detectCurrentDeviceKind(): "computer" | "mobile" {
  if (typeof window === "undefined") return "computer";
  const ua = navigator.userAgent || "";
  if (/android|iphone|ipad|ipod|mobile/i.test(ua) || window.innerWidth < 768) {
    return "mobile";
  }
  return "computer";
}

function detectCurrentDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Device";
  const ua = navigator.userAgent || "";
  const kind = detectCurrentDeviceKind();
  const os = /windows/i.test(ua)
    ? "Windows"
    : /macintosh|mac os/i.test(ua)
    ? "Mac"
    : /android/i.test(ua)
    ? "Android"
    : /iphone|ipad/i.test(ua)
    ? "iPhone/iPad"
    : /linux/i.test(ua)
    ? "Linux"
    : "Device";
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /chrome|crios/i.test(ua)
    ? "Chrome"
    : /firefox|fxios/i.test(ua)
    ? "Firefox"
    : /safari/i.test(ua)
    ? "Safari"
    : "Browser";
  return `${os} (${kind === "mobile" ? "Mobile" : "Computer"} • ${browser})`;
}

function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "dev-server";
  try {
    let id = localStorage.getItem("drn_device_id_v1");
    if (!id) {
      id = `DEV-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`;
      localStorage.setItem("drn_device_id_v1", id);
    }
    return id;
  } catch {
    return "DEV-FALLBACK";
  }
}

function getPlanDeviceLimits(planRaw: string | undefined, labObj?: any): {
  computers: number;
  mobiles: number;
  label: string;
} {
  const p = String(planRaw || "").toLowerCase();
  if (p.includes("pro") || isTrialLab(labObj, planRaw)) {
    return {
      computers: 3,
      mobiles: 2,
      label: "Pro Lab (Max 3 Computers & 2 Mobiles)",
    };
  }
  return {
    computers: 1,
    mobiles: 1,
    label: "Simple Lab (Max 1 Computer & 1 Mobile)",
  };
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  );
  if (descriptor && descriptor.set) {
    descriptor.set.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function autoFillMatchingInputs(readings: Record<string, string>): number {
  if (typeof document === "undefined") return 0;

  const inputs = Array.from(
    document.querySelectorAll<HTMLInputElement>(
      'input[type="text"], input[type="number"], input:not([type])'
    )
  ).filter((el) => {
    if (el.disabled || el.readOnly) return false;
    if (el.closest("[data-saas-controls='true']")) return false;
    return true;
  });

  let filledCount = 0;

  for (const [rawCode, val] of Object.entries(readings)) {
    const code = rawCode.toUpperCase().trim();
    const aliases = PARAMETER_ALIASES[code] || [code.toLowerCase()];

    for (const input of inputs) {
      const hay = [
        input.name || "",
        input.id || "",
        input.placeholder || "",
        input.getAttribute("aria-label") || "",
        input.getAttribute("data-param") || "",
        input.getAttribute("data-code") || "",
        input.parentElement?.textContent || "",
      ]
        .join(" ")
        .toLowerCase();

      const matched = aliases.some((alias) => {
        if (!alias) return false;
        if (alias.length <= 3) {
          return new RegExp(`(^|[^a-z0-9])${alias}([^a-z0-9]|$)`, "i").test(hay);
        }
        return hay.includes(alias);
      });

      if (matched) {
        setNativeInputValue(input, val);
        input.classList.add("ring-2", "ring-emerald-400");
        setTimeout(() => {
          input.classList.remove("ring-2", "ring-emerald-400");
        }, 2200);
        filledCount += 1;
      }
    }
  }

  return filledCount;
}

function parseAnalyzerPayload(raw: string): Record<string, string> {
  const parsed: Record<string, string> = {};
  const lines = raw.split(/\r?\n|\x03|\x04/);

  for (const line of lines) {
    const clean = line.replace(/[\x00-\x1F\x7F]/g, "").trim();
    if (!clean) continue;

    if (clean.startsWith("R|")) {
      const parts = clean.split("|");
      const rawCode = (parts[2] || "").replace(/\^+/g, " ").trim().split(" ")[0];
      const valMatch = (parts[3] || "").match(/-?\d+(\.\d+)?/);
      if (rawCode && valMatch) {
        parsed[rawCode.toUpperCase()] = valMatch[0];
        continue;
      }
    }

    if (clean.startsWith("OBX|")) {
      const parts = clean.split("|");
      const rawCode = (parts[3] || "").split("^")[0].trim();
      const valMatch = (parts[5] || "").match(/-?\d+(\.\d+)?/);
      if (rawCode && valMatch) {
        parsed[rawCode.toUpperCase()] = valMatch[0];
        continue;
      }
    }

    const kvMatch = clean.match(
      /^([A-Za-z0-9_%+\-/]{2,15})\s*[:=\t]\s*(-?\d+(\.\d+)?)/
    );
    if (kvMatch) {
      parsed[kvMatch[1].toUpperCase()] = kvMatch[2];
    }
  }

  return parsed;
}

export default function LabSaasControls({
  onAnalyzerReadings,
  planTier,
  hideHeaderActions = false,
}: LabSaasControlsProps) {
  const router = useRouter();
  const [labData, setLabData] = useState<any>(null);
  const labDataRef = useRef<any>(null);
  const [masterCfg, setMasterCfg] = useState<any>({
    upi_id: "drndigitallab@upi",
    upi_qr_data_url: "",
    simple_yearly_price: 4499,
    pro_yearly_price: 7499,
    credits_pack_size: 100,
    credits_pack_price: 299,
    machine_yearly_price: 2499,
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeCategory, setUpgradeCategory] = useState<
    "simple" | "pro" | "credits" | "machine_interface"
  >("pro");
  const [utrInput, setUtrInput] = useState("");
  const [utrStatus, setUtrStatus] = useState("");

  const [otpChannel, setOtpChannel] = useState<"mobile" | "email">("mobile");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCodeInput, setOtpCodeInput] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpStatusMsg, setOtpStatusMsg] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [activeDevices, setActiveDevices] = useState<TrackedDeviceSession[]>([]);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [deviceModalReason, setDeviceModalReason] = useState<
    "new_device" | "limit_exceeded" | "manage"
  >("manage");
  const [devOtpChannel, setDevOtpChannel] = useState<"mobile" | "email">("mobile");
  const [devOtpSent, setDevOtpSent] = useState(false);
  const [devOtpInput, setDevOtpInput] = useState("");
  const [devOtpVerified, setDevOtpVerified] = useState(false);
  const [devStatusMsg, setDevStatusMsg] = useState("");
  const checkedDeviceForAcctRef = useRef<string>("");

  const [serialLog, setSerialLog] = useState("");
  const [liveReadings, setLiveReadings] = useState<Record<string, string>>({});

  useEffect(() => {
    labDataRef.current = labData;
  }, [labData]);

  const currentDeviceId = getOrCreateDeviceId();
  const currentDeviceKind = detectCurrentDeviceKind();
  const currentDeviceLabel = detectCurrentDeviceLabel();

  const effectivePlan = isTrialLab(labData, planTier)
    ? "pro"
    : planTier || labData?.plan || labData?.plan_tier;
  const deviceLimitInfo = getPlanDeviceLimits(effectivePlan, labData);

  const registeredMobile = extractRegisteredMobile(labData);
  const registeredEmail = extractRegisteredEmail(labData);

  const getDeviceStorageKey = (labObj: any) => {
    const acct = String(
      labObj?.username || labObj?.id || labObj?.lab_name || "default_lab"
    ).toLowerCase();
    return `drn_active_devices_v1:${acct}`;
  };

  const readDevicesForLab = (labObj: any): TrackedDeviceSession[] => {
    if (typeof window === "undefined" || !labObj) return [];
    const merged: TrackedDeviceSession[] = [];
    const pushSession = (item: TrackedDeviceSession) => {
      if (!item?.deviceId) return;
      if (!merged.some((d) => d.deviceId === item.deviceId)) {
        merged.push(item);
      }
    };

    try {
      const raw = localStorage.getItem(getDeviceStorageKey(labObj));
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) arr.forEach(pushSession);
    } catch {
      // Ignore storage error
    }

    try {
      const acct = String(
        labObj?.username || labObj?.id || labObj?.lab_name || ""
      ).toLowerCase();
      const map = JSON.parse(
        localStorage.getItem("drn_account_devices_v1") || "{}"
      );
      const guardList = Array.isArray(map[`lab:${acct}`]) ? map[`lab:${acct}`] : [];
      for (const g of guardList) {
        if (!g?.device_id) continue;
        pushSession({
          deviceId: g.device_id,
          label: g.device_label || "Device",
          kind: g.device_type === "mobile" ? "mobile" : "computer",
          lastActiveAt: g.last_active_at || new Date().toLocaleString(),
        });
      }
    } catch {
      // Ignore storage error
    }

    return merged;
  };

  const writeDevicesForLab = (labObj: any, list: TrackedDeviceSession[]) => {
    if (typeof window === "undefined" || !labObj) return;
    localStorage.setItem(getDeviceStorageKey(labObj), JSON.stringify(list));
    setActiveDevices(list);
  };

  const completeCurrentDeviceLogin = (labObj?: any) => {
    const targetLab = labObj || labDataRef.current;
    if (!targetLab) return;
    const list = readDevicesForLab(targetLab).filter(
      (d) => d.deviceId !== currentDeviceId
    );
    const nextList: TrackedDeviceSession[] = [
      {
        deviceId: currentDeviceId,
        label: currentDeviceLabel,
        kind: currentDeviceKind,
        lastActiveAt: new Date().toLocaleString(),
      },
      ...list,
    ];
    writeDevicesForLab(targetLab, nextList);
    setDeviceModalOpen(false);
    setDevOtpSent(false);
    setDevOtpVerified(false);
    setDevOtpInput("");
    setDevStatusMsg("");
  };

  const registerOrCheckDeviceSession = (
    labObj: any,
    planOverride?: string,
    forceCheck = false
  ) => {
    if (!labObj || typeof window === "undefined") return;
    const acctKey = `${String(
      labObj?.username || labObj?.id || labObj?.lab_name || "default_lab"
    ).toLowerCase()}:${currentDeviceId}`;

    if (!forceCheck && checkedDeviceForAcctRef.current === acctKey) {
      setActiveDevices(readDevicesForLab(labObj));
      return;
    }

    const limits = getPlanDeviceLimits(
      planOverride || planTier || labObj.plan || labObj.plan_tier,
      labObj
    );
    const list = readDevicesForLab(labObj);
    const existingIdx = list.findIndex((d) => d.deviceId === currentDeviceId);

    if (existingIdx >= 0) {
      const updated = [...list];
      updated[existingIdx] = {
        ...updated[existingIdx],
        label: currentDeviceLabel,
        kind: currentDeviceKind,
        lastActiveAt: new Date().toLocaleString(),
      };
      writeDevicesForLab(labObj, updated);
      checkedDeviceForAcctRef.current = acctKey;
      return;
    }

    const sameKindCount = list.filter((d) => d.kind === currentDeviceKind).length;
    const maxForKind =
      currentDeviceKind === "computer" ? limits.computers : limits.mobiles;

    checkedDeviceForAcctRef.current = acctKey;

    if (sameKindCount >= maxForKind) {
      setActiveDevices(list);
      setDevOtpSent(false);
      setDevOtpVerified(false);
      setDevOtpInput("");
      setDevStatusMsg("");
      setDeviceModalReason("limit_exceeded");
      setDeviceModalOpen(true);
    } else {
      completeCurrentDeviceLogin(labObj);
    }
  };

  const handleRemoveDevice = (targetDeviceId: string) => {
    const targetLab = labDataRef.current;
    if (!targetLab) return;
    if (!devOtpVerified) {
      setDevStatusMsg("Please verify OTP first before removing a device.");
      return;
    }
    const filtered = readDevicesForLab(targetLab).filter(
      (d) => d.deviceId !== targetDeviceId
    );
    writeDevicesForLab(targetLab, filtered);

    const limits = getPlanDeviceLimits(
      planTier || targetLab.plan || targetLab.plan_tier,
      targetLab
    );
    const sameKindCount = filtered.filter(
      (d) => d.kind === currentDeviceKind
    ).length;
    const maxForKind =
      currentDeviceKind === "computer" ? limits.computers : limits.mobiles;

    if (sameKindCount < maxForKind) {
      completeCurrentDeviceLogin(targetLab);
    } else {
      setDevStatusMsg(
        `Removed device. Still at ${sameKindCount}/${maxForKind} ${currentDeviceKind} limit—remove one more to log in.`
      );
    }
  };

  const handleSendDeviceOtp = async (channel: "mobile" | "email") => {
    setDevOtpChannel(channel);
    const targetLab = labDataRef.current;
    const dest = channel === "mobile" ? registeredMobile : registeredEmail;
    if (!dest) {
      setDevStatusMsg(
        `No registered ${
          channel === "mobile" ? "mobile number" : "Gmail"
        } found on this account.`
      );
      return;
    }
    const key = `lab_dev:${String(
      targetLab?.username || targetLab?.id || "default"
    ).toLowerCase()}`;
    const sent = await dispatchAccountOtp({
      accountKey: key,
      channel,
      destination: dest,
      purpose: "DEVICE_ACCESS_OTP",
    });
    setDevOtpSent(true);
    setDevStatusMsg(formatOtpBanner(sent.infoText, sent.code));
  };

  const handleVerifyDeviceOtp = () => {
    const targetLab = labDataRef.current;
    const key = `lab_dev:${String(
      targetLab?.username || targetLab?.id || "default"
    ).toLowerCase()}`;
    if (!verifyAccountOtp(key, devOtpInput)) {
      setDevStatusMsg("Invalid or expired OTP.");
      return;
    }
    setDevOtpVerified(true);
    if (deviceModalReason === "new_device") {
      completeCurrentDeviceLogin(targetLab);
    } else {
      setDevStatusMsg(
        "OTP verified! Click 'Remove Device' on an existing device below to free a slot and log in."
      );
    }
  };

  const emitAnalyzerReadings = (incoming: Record<string, string>) => {
    if (Object.keys(incoming).length === 0) return;
    const merged = { ...liveReadings, ...incoming };
    setLiveReadings(merged);
    if (onAnalyzerReadings) onAnalyzerReadings(merged);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("drn-analyzer-readings", { detail: merged })
      );
      const filled = autoFillMatchingInputs(incoming);
      if (filled > 0) {
        setSerialLog(`Auto-filled ${filled} matching input field(s) on page.`);
      }
    }
  };

  const handleSimulateSampleReadings = () => {
    const sample: Record<string, string> = {
      GLU: "98",
      HGB: "13.6",
      WBC: "6.8",
      PLT: "245",
      CREA: "0.9",
      UREA: "24",
    };
    setSerialLog("Simulated analyzer readings sent.");
    emitAnalyzerReadings(sample);
  };

  useEffect(() => {
    const readLocalLab = () => {
      try {
        const localLab = JSON.parse(
          localStorage.getItem("drn_active_lab") || "null"
        );
        const allSaasLabs = JSON.parse(
          localStorage.getItem("drn_saas_labs") || "[]"
        );
        let mergedLab = localLab;
        if (localLab && Array.isArray(allSaasLabs)) {
          const matchedAdmin = allSaasLabs.find(
            (l: any) =>
              l.id === localLab.id ||
              (l.username &&
                localLab.username &&
                String(l.username).toLowerCase() ===
                  String(localLab.username).toLowerCase())
          );
          if (matchedAdmin) {
            mergedLab = { ...localLab, ...matchedAdmin };
          }
        }

        const machineFlag = localStorage.getItem("drn_machine_interface_active");
        if (mergedLab) {
          const trialMode = isTrialLab(mergedLab, planTier);
          const planLower = String(
            planTier || mergedLab.plan || mergedLab.plan_tier || ""
          ).toLowerCase();
          const statusLower = String(mergedLab.status || "").toLowerCase();
          const unlocked =
            !trialMode &&
            (machineFlag === "1" ||
              Boolean(mergedLab.machine_interface_active) ||
              Boolean(mergedLab.machine_interfacing) ||
              (planLower === "pro" && statusLower !== "inactive"));
          const hydrated = {
            ...mergedLab,
            machine_interface_active:
              machineFlag === "0" ? false : unlocked,
          };
          setLabData(hydrated);
          labDataRef.current = hydrated;
          registerOrCheckDeviceSession(hydrated, planTier);
        }
      } catch {
        // Ignore parse error
      }
    };

    const syncLabState = async () => {
      readLocalLab();
      try {
        const localLab = JSON.parse(
          localStorage.getItem("drn_active_lab") || "null"
        );
        if (localLab?.id && !String(localLab.id).startsWith("LAB-")) {
          const { data: freshLab } = await supabase
            .from("labs")
            .select("*")
            .eq("id", localLab.id)
            .maybeSingle();
          if (freshLab) {
            setLabData((prev: any) => {
              const merged = { ...(prev || {}), ...localLab, ...freshLab };
              localStorage.setItem("drn_active_lab", JSON.stringify(merged));
              return merged;
            });
          }
        }
      } catch {
        // Keep local lab state
      }

      try {
        const localCfg = JSON.parse(
          localStorage.getItem("drn_master_config") || "null"
        );
        if (localCfg) setMasterCfg((prev: any) => ({ ...prev, ...localCfg }));
      } catch {
        // Ignore parse error
      }

      try {
        const { data: remoteCfg } = await supabase
          .from("master_settings")
          .select("*")
          .eq("id", 1)
          .maybeSingle();
        if (remoteCfg) {
          setMasterCfg((prev: any) => ({ ...prev, ...remoteCfg }));
          localStorage.setItem("drn_master_config", JSON.stringify(remoteCfg));
        }
      } catch {
        // Keep local config
      }
    };

    void syncLabState();

    const onCustomUpdate = (e: any) => {
      if (e?.detail) {
        setLabData((prev: any) => ({ ...(prev || {}), ...e.detail }));
      } else {
        readLocalLab();
      }
    };

    const onOpenDevices = () => {
      setActiveDevices(readDevicesForLab(labDataRef.current));
      setDeviceModalReason("manage");
      setDevOtpSent(false);
      setDevOtpVerified(false);
      setDevOtpInput("");
      setDevStatusMsg("");
      setDeviceModalOpen(true);
    };

    const onOpenSettings = () => {
      setSettingsOpen(true);
    };

    window.addEventListener("drn-lab-plan-updated", onCustomUpdate);
    window.addEventListener("drn-open-devices-modal", onOpenDevices);
    window.addEventListener("drn-open-lab-settings", onOpenSettings);
    window.addEventListener("storage", readLocalLab);
    return () => {
      window.removeEventListener("drn-lab-plan-updated", onCustomUpdate);
      window.removeEventListener("drn-open-devices-modal", onOpenDevices);
      window.removeEventListener("drn-open-lab-settings", onOpenSettings);
      window.removeEventListener("storage", readLocalLab);
    };
  }, [planTier]);

  useEffect(() => {
    if (!labData?.id || String(labData.id).startsWith("LAB-")) return;

    const channel = supabase
      .channel(`lab-row-${labData.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "labs",
          filter: `id=eq.${labData.id}`,
        },
        (payload: any) => {
          if (payload?.new) {
            setLabData((prev: any) => {
              const merged = { ...(prev || {}), ...payload.new };
              localStorage.setItem("drn_active_lab", JSON.stringify(merged));
              return merged;
            });
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [labData?.id]);

  useEffect(() => {
    if (!labData?.id || !labData?.machine_interface_active) return;

    const channel = supabase
      .channel(`machine-readings-${labData.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "analyzer_readings",
          filter: `lab_id=eq.${labData.id}`,
        },
        (payload: any) => {
          const row = payload?.new;
          if (row?.readings && typeof row.readings === "object") {
            setSerialLog(
              `Bridge packet received (${row.analyzer_name || "COM Analyzer"})`
            );
            emitAnalyzerReadings(row.readings);
          } else if (row?.raw_payload) {
            const parsed = parseAnalyzerPayload(String(row.raw_payload));
            setSerialLog("Bridge raw packet parsed");
            emitAnalyzerReadings(parsed);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [labData?.id, labData?.machine_interface_active]);

  const planLower = String(effectivePlan || "").toLowerCase();
  const isMachineUnlocked = Boolean(
    !isTrialLab(labData, planTier) &&
      (labData?.machine_interface_active ||
        labData?.machine_interfacing ||
        labData?.machine_interfacing_enabled ||
        planLower === "pro")
  );

  const openPaymentPopup = (
    cat: "simple" | "pro" | "credits" | "machine_interface"
  ) => {
    setUpgradeCategory(cat);
    setUtrInput("");
    setUtrStatus("");
    setUpgradeModalOpen(true);
  };

  const getSelectedPrice = () => {
    if (upgradeCategory === "simple")
      return {
        label: "Simple Plan (1 Year)",
        amount: masterCfg.simple_yearly_price || 4499,
      };
    if (upgradeCategory === "pro")
      return {
        label: "Pro Lab Plan (1 Year)",
        amount: masterCfg.pro_yearly_price || 7499,
      };
    if (upgradeCategory === "credits")
      return {
        label: `Extra Enrollment Credits (+${masterCfg.credits_pack_size || 100})`,
        amount: masterCfg.credits_pack_price || 299,
      };
    return {
      label: "Machine Interfacing Add-On (1 Year — Up to 3 Analyzers)",
      amount: masterCfg.machine_yearly_price || 2499,
    };
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (utrInput.trim().length < 6 || !labData) {
      setUtrStatus("Please enter a valid UTR / Transaction Reference number.");
      return;
    }

    const pkg = getSelectedPrice();
    const newReq = {
      id: `UTR-${Date.now()}`,
      lab_id: labData.id,
      lab_name: labData.lab_name || labData.username,
      category: upgradeCategory,
      plan_label: pkg.label,
      amount: pkg.amount,
      utr_number: utrInput.trim(),
      status: "pending",
      created_at: new Date().toISOString(),
    };

    const existing = JSON.parse(
      localStorage.getItem("drn_utr_requests") || "[]"
    );
    localStorage.setItem(
      "drn_utr_requests",
      JSON.stringify([newReq, ...existing])
    );
    try {
      await supabase.from("payment_requests").insert(newReq);
    } catch {
      // Keep local queue
    }

    setUtrStatus(
      "UTR submitted! Master Admin will verify and activate your plan shortly."
    );
    setUtrInput("");
  };

  const handleConnectWebSerial = async () => {
    if (!isMachineUnlocked) {
      openPaymentPopup("machine_interface");
      return;
    }

    try {
      const nav: any = navigator;
      if (!nav.serial) {
        setSerialLog(
          "Use Google Chrome or Microsoft Edge on PC for USB/COM Serial connection."
        );
        return;
      }
      const port = await nav.serial.requestPort();
      await port.open({ baudRate: 9600 });
      setSerialLog("Connected to analyzer! Waiting for ASTM/HL7/Serial data...");

      const decoder = new TextDecoderStream();
      port.readable.pipeTo(decoder.writable);
      const reader = decoder.readable.getReader();

      let collected = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          collected += value;
          setSerialLog(`Received: ${collected.slice(-120)}`);
          const parsed = parseAnalyzerPayload(collected);
          if (Object.keys(parsed).length > 0) {
            emitAnalyzerReadings(parsed);
          }
        }
      }
    } catch (err: any) {
      setSerialLog(err?.message || "Serial port closed.");
    }
  };

  const handleCopyReadings = () => {
    const text = Object.entries(liveReadings)
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");
    navigator.clipboard.writeText(text);
    setSerialLog("Copied live analyzer readings to clipboard!");
  };

  const handleSendPasswordOtp = async (channel: "mobile" | "email") => {
    setOtpChannel(channel);
    const dest = channel === "mobile" ? registeredMobile : registeredEmail;
    if (!dest) {
      setOtpStatusMsg(
        `No registered ${
          channel === "mobile" ? "mobile number" : "Gmail"
        } found on this account.`
      );
      return;
    }
    const key = `lab_chg:${String(
      labData?.username || labData?.id || "default"
    ).toLowerCase()}`;
    const sent = await dispatchAccountOtp({
      accountKey: key,
      channel,
      destination: dest,
      purpose: "CHANGE_PASSWORD_SETTINGS",
    });
    setOtpSent(true);
    setOtpStatusMsg(formatOtpBanner(sent.infoText, sent.code));
  };

  const handleVerifyPasswordOtp = () => {
    const key = `lab_chg:${String(
      labData?.username || labData?.id || "default"
    ).toLowerCase()}`;
    if (!verifyAccountOtp(key, otpCodeInput)) {
      setOtpStatusMsg("Invalid or expired OTP.");
      return;
    }
    setOtpVerified(true);
    setOtpStatusMsg("OTP verified! Enter your new password below.");
  };

  const handleChangeLabPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpVerified) {
      setOtpStatusMsg("Please verify OTP via registered Mobile or Gmail first.");
      return;
    }
    if (!labData || newPassword.trim().length < 4) return;
    const updated = { ...labData, password: newPassword.trim() };
    setLabData(updated);
    localStorage.setItem("drn_active_lab", JSON.stringify(updated));

    const cachedLabs = JSON.parse(
      localStorage.getItem("drn_saas_labs") || "[]"
    );
    const nextCached = cachedLabs.map((l: any) =>
      l.id === labData.id || l.username === labData.username
        ? { ...l, password: newPassword.trim() }
        : l
    );
    localStorage.setItem("drn_saas_labs", JSON.stringify(nextCached));

    if (labData.id && !String(labData.id).startsWith("LAB-")) {
      try {
        await supabase
          .from("labs")
          .update({ password: newPassword.trim() })
          .eq("id", labData.id);
      } catch {
        // Keep local password update
      }
    }
    setNewPassword("");
    setOtpCodeInput("");
    setOtpSent(false);
    setOtpVerified(false);
    setOtpStatusMsg("Password updated successfully!");
  };

  const handleLabLogout = () => {
    if (labData) {
      const remaining = readDevicesForLab(labData).filter(
        (d) => d.deviceId !== currentDeviceId
      );
      writeDevicesForLab(labData, remaining);
    }
    checkedDeviceForAcctRef.current = "";
    localStorage.removeItem("drn_active_lab");
    sessionStorage.removeItem("drn_lab_session_active");
    document.cookie = "drn_role=; path=/; max-age=0";
    router.push("/");
  };

  return (
    <div data-saas-controls="true">
      {!hideHeaderActions && (
        <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-2 bg-slate-900 border-b border-slate-800">
          {isMachineUnlocked && (
            <button
              type="button"
              onClick={handleSimulateSampleReadings}
              style={BLUE_BLACK_RADIANT_STYLE}
              className="rounded-xl px-3 py-1.5 text-xs font-bold text-white"
            >
              🧪 Test Auto-Fill
            </button>
          )}

          <button
            type="button"
            onClick={handleConnectWebSerial}
            style={
              isMachineUnlocked
                ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                : BLUE_BLACK_RADIANT_STYLE
            }
            className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold uppercase text-white transition"
          >
            <span>{isMachineUnlocked ? "🔌" : "🔒"}</span>
            <span>
              {isMachineUnlocked
                ? "Connect Analyzer (USB/COM)"
                : "Machine Interfacing (Subscribe)"}
            </span>
          </button>

          {isMachineUnlocked && (
            <a
              href="/drn_machine_bridge.py"
              download="drn_machine_bridge.py"
              style={BLUE_BLACK_RADIANT_STYLE}
              className="rounded-xl px-3 py-1.5 text-xs font-bold text-white"
            >
              ⬇ Python COM Bridge
            </a>
          )}
        </div>
      )}

      {serialLog && (
        <div className="bg-blue-950/80 border-b border-blue-500/40 px-4 py-1.5 text-[11px] text-blue-200">
          {serialLog}
        </div>
      )}

      {Object.keys(liveReadings).length > 0 && (
        <div className="bg-slate-900/95 border-b border-blue-500/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-black uppercase text-sky-400">
              🧪 Live Analyzer Values:
            </span>
            {Object.entries(liveReadings).map(([code, val]) => (
              <span
                key={code}
                className="rounded-lg border border-blue-500/40 bg-blue-950/70 px-2.5 py-1 text-xs font-bold text-white"
              >
                {code}: <strong className="text-sky-300">{val}</strong>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => autoFillMatchingInputs(liveReadings)}
              style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
              className="rounded-lg px-3 py-1 text-[11px] font-bold text-white"
            >
              Auto-Fill Now
            </button>
            <button
              type="button"
              onClick={handleCopyReadings}
              style={BLUE_BLACK_RADIANT_STYLE}
              className="rounded-lg px-3 py-1 text-[11px] font-bold text-white"
            >
              Copy Values
            </button>
            <button
              type="button"
              onClick={() => setLiveReadings({})}
              style={BLUE_BLACK_RADIANT_STYLE}
              className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {deviceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
          <div className="w-full max-w-lg rounded-2xl border border-sky-500/40 bg-slate-900 p-6 text-slate-100 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black uppercase text-sky-400">
                  {deviceModalReason === "limit_exceeded"
                    ? "Device Limit Reached — Remove a Device"
                    : deviceModalReason === "new_device"
                    ? "New Device Login — OTP Verification"
                    : "Logged-In Devices & Session Limit"}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {deviceLimitInfo.label} • Current: {currentDeviceLabel}
                </p>
              </div>
              {deviceModalReason === "manage" && (
                <button
                  type="button"
                  onClick={() => setDeviceModalOpen(false)}
                  style={BLUE_BLACK_RADIANT_STYLE}
                  className="rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2">
              <div className="text-xs font-bold text-slate-300">
                Devices Logged In With This Account ({activeDevices.length}):
              </div>
              {activeDevices.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  No other active devices recorded yet.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {activeDevices.map((dev) => (
                    <div
                      key={dev.deviceId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">
                          {dev.label}{" "}
                          {dev.deviceId === currentDeviceId && (
                            <span className="ml-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                              THIS DEVICE
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Last active: {dev.lastActiveAt}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDevice(dev.deviceId)}
                        style={RED_BLACK_RADIANT_BTN_STYLE}
                        className="rounded-lg px-3 py-1 text-[11px] font-bold text-white"
                      >
                        Remove Device
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!devOtpVerified && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-amber-300">
                  Verify OTP via Registered Mobile or Gmail:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSendDeviceOtp("mobile")}
                    style={
                      devOtpChannel === "mobile"
                        ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                        : BLUE_BLACK_RADIANT_STYLE
                    }
                    className={`rounded-lg py-1.5 text-[11px] font-bold text-white ${
                      devOtpChannel === "mobile" ? "" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    Mobile OTP{" "}
                    {registeredMobile
                      ? `(${maskContactTarget("mobile", registeredMobile)})`
                      : "(None)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSendDeviceOtp("email")}
                    style={
                      devOtpChannel === "email"
                        ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                        : BLUE_BLACK_RADIANT_STYLE
                    }
                    className={`rounded-lg py-1.5 text-[11px] font-bold text-white ${
                      devOtpChannel === "email" ? "" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    Gmail OTP{" "}
                    {registeredEmail
                      ? `(${maskContactTarget("email", registeredEmail)})`
                      : "(None)"}
                  </button>
                </div>

                {devOtpSent && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="Enter 6-digit OTP"
                      value={devOtpInput}
                      onChange={(e) =>
                        setDevOtpInput(e.target.value.replace(/\D/g, ""))
                      }
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white text-center font-bold tracking-widest"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyDeviceOtp}
                      style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                      className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                    >
                      Verify OTP
                    </button>
                  </div>
                )}
              </div>
            )}

            {devStatusMsg && (
              <p className="text-xs font-semibold text-sky-300">
                {devStatusMsg}
              </p>
            )}

            {deviceModalReason === "new_device" && devOtpVerified && (
              <button
                type="button"
                onClick={() => completeCurrentDeviceLogin()}
                style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                className="w-full rounded-xl py-2.5 text-xs font-bold uppercase text-white"
              >
                Continue Login on This Device
              </button>
            )}
          </div>
        </div>
      )}

      {upgradeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
          <div className="w-full max-w-md rounded-2xl border border-sky-500/40 bg-slate-900 p-6 text-slate-100 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black uppercase text-sky-400">
                Subscription &amp; Add-On Activation
              </h3>
              <button
                type="button"
                onClick={() => setUpgradeModalOpen(false)}
                style={BLUE_BLACK_RADIANT_STYLE}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-white"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUpgradeCategory("simple")}
                style={
                  upgradeCategory === "simple"
                    ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                    : BLUE_BLACK_RADIANT_STYLE
                }
                className={`rounded-lg py-2 text-xs font-bold text-white ${
                  upgradeCategory === "simple" ? "" : "opacity-75 hover:opacity-100"
                }`}
              >
                Simple (₹{masterCfg.simple_yearly_price}/yr)
              </button>
              <button
                type="button"
                onClick={() => setUpgradeCategory("pro")}
                style={
                  upgradeCategory === "pro"
                    ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                    : BLUE_BLACK_RADIANT_STYLE
                }
                className={`rounded-lg py-2 text-xs font-bold text-white ${
                  upgradeCategory === "pro" ? "" : "opacity-75 hover:opacity-100"
                }`}
              >
                Pro Lab (₹{masterCfg.pro_yearly_price}/yr)
              </button>
              <button
                type="button"
                onClick={() => setUpgradeCategory("credits")}
                style={
                  upgradeCategory === "credits"
                    ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                    : BLUE_BLACK_RADIANT_STYLE
                }
                className={`rounded-lg py-2 text-xs font-bold text-white ${
                  upgradeCategory === "credits" ? "" : "opacity-75 hover:opacity-100"
                }`}
              >
                +{masterCfg.credits_pack_size} Credits (₹
                {masterCfg.credits_pack_price})
              </button>
              <button
                type="button"
                onClick={() => setUpgradeCategory("machine_interface")}
                style={
                  upgradeCategory === "machine_interface"
                    ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                    : BLUE_BLACK_RADIANT_STYLE
                }
                className={`rounded-lg py-2 text-xs font-bold text-white ${
                  upgradeCategory === "machine_interface"
                    ? ""
                    : "opacity-75 hover:opacity-100"
                }`}
              >
                Machine Sync (₹{masterCfg.machine_yearly_price}/yr)
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-center space-y-2">
              <p className="text-xs font-bold text-white">
                {getSelectedPrice().label}
              </p>
              <p className="text-2xl font-black text-sky-300">
                ₹{getSelectedPrice().amount.toLocaleString("en-IN")}
              </p>
              {upgradeCategory === "machine_interface" && (
                <p className="text-[11px] text-slate-400">
                  Connect up to 3 analyzers (CBC, Biochemistry, Urine/FIA) via
                  USB/COM or Python Multi-Port Bridge.
                </p>
              )}

              {masterCfg.upi_qr_data_url && (
                <img
                  src={masterCfg.upi_qr_data_url}
                  alt="Scan UPI QR"
                  className="mx-auto h-36 w-36 rounded-xl bg-white p-2 object-contain"
                />
              )}

              <div className="rounded-lg bg-slate-900 px-3 py-2 text-xs">
                UPI ID:{" "}
                <strong className="text-sky-300 select-all">
                  {masterCfg.upi_id}
                </strong>
              </div>
              <p className="text-[11px] text-slate-400">
                Pay via UPI QR / UPI ID (or hand-to-hand to Master Admin), then
                enter UTR below or ask Admin to activate.
              </p>
            </div>

            <form onSubmit={handleSubmitUtr} className="space-y-2">
              <input
                type="text"
                placeholder="Enter 12-digit UTR / Reference No. (Optional if paid in hand)"
                value={utrInput}
                onChange={(e) => setUtrInput(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              {utrStatus && (
                <p className="text-xs font-semibold text-sky-300">
                  {utrStatus}
                </p>
              )}
              <button
                type="submit"
                style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                className="w-full rounded-xl py-2.5 text-xs font-bold uppercase text-white"
              >
                Submit UTR for Verification
              </button>
            </form>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black uppercase text-sky-400">
                <span className="text-red-500 mr-1.5">⚙</span>Laboratory Account
                Settings
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                style={BLUE_BLACK_RADIANT_STYLE}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-white"
              >
                ✕
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs space-y-1">
              <p>
                <span className="text-slate-400">Lab Name:</span>{" "}
                <strong>{labData?.lab_name || "DRN LABORATORY"}</strong>
              </p>
              <p>
                <span className="text-slate-400">
                  Lab ID (for Python Bridge):
                </span>{" "}
                <strong className="text-sky-300 select-all">
                  {labData?.id || "N/A"}
                </strong>
              </p>
              <p>
                <span className="text-slate-400">Current Plan:</span>{" "}
                <strong className="uppercase text-sky-300">
                  {effectivePlan || "Active"}
                </strong>{" "}
                (Valid till {labData?.expiry_date || "—"})
              </p>
              <p>
                <span className="text-slate-400">Device Limit:</span>{" "}
                <strong className="text-sky-300">{deviceLimitInfo.label}</strong>
              </p>
              <p>
                <span className="text-slate-400">Enrollments Used:</span>{" "}
                <strong className="text-white">
                  {labData?.used_entries || 0}
                </strong>{" "}
                {String(effectivePlan || "").toLowerCase() !== "pro" && (
                  <span className="text-slate-400">
                    / {labData?.monthly_limit ?? 300} monthly
                  </span>
                )}
              </p>
              <p>
                <span className="text-slate-400">Extra Enrollment Credits:</span>{" "}
                <strong className="text-amber-300">
                  {labData?.extra_credits || 0}
                </strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                openPaymentPopup("pro");
              }}
              style={BLUE_BLACK_RADIANT_STYLE}
              className="w-full rounded-xl py-2.5 text-xs font-bold uppercase text-white"
            >
              Renew Plan / Add Credits / Machine Interface
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                openPaymentPopup("credits");
              }}
              style={BLUE_BLACK_RADIANT_STYLE}
              className="w-full rounded-xl py-2 text-xs font-bold uppercase text-white"
            >
              + Buy Extra Enrollment Credits
            </button>

            <form
              onSubmit={handleChangeLabPassword}
              className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2.5"
            >
              <label className="block text-xs font-bold text-slate-300">
                Change Lab Login Password (via Registered Mobile / Gmail OTP)
              </label>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleSendPasswordOtp("mobile")}
                  style={
                    otpChannel === "mobile"
                      ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                      : BLUE_BLACK_RADIANT_STYLE
                  }
                  className={`rounded-lg py-1.5 text-[11px] font-bold text-white ${
                    otpChannel === "mobile" ? "" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  Mobile OTP{" "}
                  {registeredMobile
                    ? `(${maskContactTarget("mobile", registeredMobile)})`
                    : "(None)"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSendPasswordOtp("email")}
                  style={
                    otpChannel === "email"
                      ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                      : BLUE_BLACK_RADIANT_STYLE
                  }
                  className={`rounded-lg py-1.5 text-[11px] font-bold text-white ${
                    otpChannel === "email" ? "" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  Gmail OTP{" "}
                  {registeredEmail
                    ? `(${maskContactTarget("email", registeredEmail)})`
                    : "(None)"}
                </button>
              </div>

              {otpSent && !otpVerified && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otpCodeInput}
                    onChange={(e) =>
                      setOtpCodeInput(e.target.value.replace(/\D/g, ""))
                    }
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white text-center font-bold tracking-widest"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyPasswordOtp}
                    style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                    className="rounded-xl px-3.5 py-2 text-xs font-bold text-white"
                  >
                    Verify OTP
                  </button>
                </div>
              )}

              {otpStatusMsg && (
                <p className="text-[11px] font-semibold text-sky-300">
                  {otpStatusMsg}
                </p>
              )}

              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                >
                  Save
                </button>
              </div>
            </form>

            <button
              type="button"
              onClick={handleLabLogout}
              style={RED_BLACK_RADIANT_BTN_STYLE}
              className="w-full rounded-xl py-2.5 text-xs font-bold uppercase text-white"
            >
              Logout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}