'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import LabSaasControls from '@/app/components/LabSaasControls';
import {
  ALL_DIAGNOSTIC_TESTS,
  DEPARTMENTS,
  DiagnosticTestItem,
  evaluateParameterFlag,
  MASTER_HEALTH_PACKAGES,
  MasterHealthPackage,
  TestParameter,
} from '@/lib/testCatalog';
import {
  BilledTestItem,
  exportPatientsToCsv,
  generateA4Report,
  generateBarcodeLabels,
  generateBillInvoice,
  generateSampleCollectionSlip,
  LabBrandingConfig,
  PatientLabRecord,
  shareReportPdfOnWhatsApp,
} from '@/lib/labPrintHelpers';
import { consumeBilledEntryCredit, normalizeLabMonthlyUsage } from '@/lib/LabPlanGuard';
import type { B2BPartner } from '@/app/b2b/page';

let cachedSupabase: SupabaseClient | null = null;

function getSupabase(): SupabaseClient {
  if (cachedSupabase) return cachedSupabase;
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || 'https://placeholder.supabase.co';
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || 'placeholder-anon-key';
  cachedSupabase = createClient(supabaseUrl, supabaseAnonKey);
  return cachedSupabase;
}

type LabViewTab =
  | 'enrollment'
  | 'billing'
  | 'today'
  | 'history'
  | 'referral_income'
  | 'settings';

type LiveSyncStatus = 'connecting' | 'live' | 'reconnecting';

interface PlatformConfig {
  upi_id: string;
  merchant_name: string;
  qr_image_url?: string | null;
  plan_monthly_price: number;
  plan_quarterly_price: number;
  plan_halfyearly_price: number;
  plan_yearly_price: number;
  starter_monthly_limit: number;
  credit_pack_entries: number;
  credit_pack_price: number;
  pro_monthly_price: number;
  pro_quarterly_price: number;
  pro_halfyearly_price: number;
  pro_yearly_price: number;
}

const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  upi_id: '9845980908@ybl',
  merchant_name: 'DRN DIGITAL LAB SOFTWARE',
  qr_image_url: null,
  plan_monthly_price: 499,
  plan_quarterly_price: 1299,
  plan_halfyearly_price: 2499,
  plan_yearly_price: 4499,
  starter_monthly_limit: 500,
  credit_pack_entries: 100,
  credit_pack_price: 100,
  pro_monthly_price: 799,
  pro_quarterly_price: 2199,
  pro_halfyearly_price: 4199,
  pro_yearly_price: 7499,
};

const LAB_NAME_FONT_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Classic Bold Sans (Arial / Helvetica)', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Royal Serif (Georgia / Times)', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Modern Geometric (Trebuchet / Verdana)', value: '"Trebuchet MS", Verdana, sans-serif' },
  { label: 'Executive Impact (Impact / Arial Black)', value: '"Arial Black", Gadget, sans-serif' },
  { label: 'Technical Monospace (Courier)', value: '"Courier New", Courier, monospace' },
];

const LAB_NAME_COLOR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Royal Navy Blue', hex: '#1e3a8a' },
  { label: 'Crimson Medical Red', hex: '#991b1b' },
  { label: 'Emerald Clinical Green', hex: '#065f46' },
  { label: 'Deep Indigo Purple', hex: '#3730a3' },
  { label: 'Jet Black', hex: '#0f172a' },
  { label: 'Teal Cyan', hex: '#0f766e' },
];

const GREEN_BLACK_RADIANT_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #050507 0%, #052e16 52%, #15803d 100%)',
  boxShadow: '0 0 12px rgba(21, 128, 61, 0.42)',
  border: '1px solid rgba(74, 222, 128, 0.45)',
};

const GREEN_BLACK_RADIANT_ACTIVE_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #022c22 0%, #065f46 45%, #10b981 100%)',
  boxShadow: '0 0 22px rgba(16, 185, 129, 0.9), 0 0 8px rgba(110, 231, 183, 0.65)',
  border: '1.5px solid #6ee7b7',
};

const TOP_UTILITY_BLUE_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #090d16 0%, #172554 55%, #1d4ed8 100%)',
  boxShadow: '0 0 12px rgba(29, 78, 216, 0.45)',
  border: '1px solid rgba(147, 197, 253, 0.45)',
};

const ORANGE_BLACK_RADIANT_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #09090b 0%, #7c2d12 52%, #ea580c 100%)',
  boxShadow: '0 0 16px rgba(234, 88, 12, 0.5)',
  border: '1px solid rgba(251, 146, 60, 0.65)',
};

const ORANGE_PACKAGE_PILL_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #431407 0%, #c2410c 52%, #f97316 100%)',
  boxShadow: '0 0 15px rgba(249, 115, 22, 0.6)',
  border: '1.5px solid #fdba74',
};

const GREEN_RED_RADIANT_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #052e16 0%, #15803d 48%, #991b1b 100%)',
  boxShadow: '0 0 18px rgba(34, 197, 94, 0.35), 0 0 18px rgba(220, 38, 38, 0.35)',
  border: '1px solid rgba(134, 239, 172, 0.55)',
};

const SKY_RED_GRADIENT_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 48%, #dc2626 100%)',
  boxShadow: '0 0 16px rgba(56, 189, 248, 0.45), 0 0 14px rgba(220, 38, 38, 0.35)',
  border: '1px solid rgba(186, 230, 253, 0.7)',
};

const RED_WHITE_GRADIENT_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #dc2626 0%, #ef4444 55%, #ffffff 135%)',
  boxShadow: '0 0 14px rgba(239, 68, 68, 0.45)',
  border: '1px solid rgba(254, 202, 202, 0.85)',
};

const ROYAL_BLUE_YELLOW_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 58%, #eab308 120%)',
  boxShadow: '0 0 13px rgba(37, 99, 235, 0.45), 0 0 8px rgba(234, 179, 8, 0.25)',
  border: '1px solid rgba(253, 224, 71, 0.65)',
};

const RED_BLACK_RADIANT_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #090608 0%, #7f1d1d 52%, #dc2626 100%)',
  boxShadow: '0 0 14px rgba(220, 38, 38, 0.55)',
  border: '1px solid rgba(248, 113, 113, 0.7)',
};

const INPUT_FIELD_CLASS =
  'w-full rounded-lg bg-slate-950 border border-slate-600/90 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/50';

function detectAutoTitle(
  genderVal: string,
  ageVal: string,
  unitVal: string,
  nameVal: string
): string {
  const cleanName = nameVal.trim();
  if (/^dr\.?\s/i.test(cleanName)) {
    return 'Dr.';
  }

  const numAge = Number(ageVal);
  const hasValidAge = ageVal.trim() !== '' && !Number.isNaN(numAge) && numAge >= 0;

  if (hasValidAge) {
    if (unitVal === 'Days' || unitVal === 'Months') {
      return 'Baby';
    }
    if (unitVal === 'Years' && numAge < 3) {
      return 'Baby';
    }
  }

  if (genderVal === 'Male') {
    if (hasValidAge && unitVal === 'Years' && numAge < 18) {
      return 'Master';
    }
    return 'Mr.';
  }

  if (genderVal === 'Female') {
    if (hasValidAge && unitVal === 'Years' && numAge < 18) {
      return 'Ms.';
    }
    return 'Mrs.';
  }

  if (hasValidAge && unitVal === 'Years' && numAge < 18) {
    return 'Ms.';
  }
  return 'Mx.';
}

function resolveLabPlanAndInterfacing(rawObj: any): {
  resolvedTier: 'starter' | 'pro';
  isActive: boolean;
  isInactivePlan: boolean;
  machineInterfacingEnabled: boolean;
} {
  if (!rawObj || typeof rawObj !== 'object') {
    return {
      resolvedTier: 'starter',
      isActive: false,
      isInactivePlan: false,
      machineInterfacingEnabled: false,
    };
  }
  const planStr = String(
    rawObj.plan || rawObj.plan_tier || rawObj.active_pack || ''
  ).toLowerCase();
  const statusStr = String(
    rawObj.status || rawObj.subscription_status || ''
  ).toLowerCase();
  const isInactivePlan = planStr === 'inactive' || statusStr === 'inactive';
  const isActivated =
    !isInactivePlan &&
    (rawObj.is_active === true ||
      rawObj.active === true ||
      planStr === 'pro' ||
      planStr === 'simple' ||
      planStr === 'trial' ||
      statusStr === 'active' ||
      statusStr === 'activated' ||
      statusStr === 'approved');

  const isPro = planStr.includes('pro');
  const resolvedTier: 'starter' | 'pro' = isPro ? 'pro' : 'starter';
  const machineInterfacingEnabled =
    rawObj.machine_interface_active === true ||
    rawObj.machine_interfacing === true ||
    rawObj.machine_interfacing_enabled === true ||
    (isActivated && isPro);

  return {
    resolvedTier,
    isActive: isActivated,
    isInactivePlan,
    machineInterfacingEnabled,
  };
}

function removeLightBackgroundDataUrl(
  dataUrl: string,
  _threshold = 228,
  maxDimension = 300
): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width || 200;
        const srcH = img.naturalHeight || img.height || 100;
        const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
        const outW = Math.max(1, Math.round(srcW * scale));
        const outH = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, outW, outH);
        const imageData = ctx.getImageData(0, 0, outW, outH);
        const px = imageData.data;

        let bgR = 0;
        let bgG = 0;
        let bgB = 0;
        let borderSamples = 0;
        const samplePixel = (x: number, y: number) => {
          const idx = (y * outW + x) * 4;
          if (px[idx + 3] > 20) {
            bgR += px[idx];
            bgG += px[idx + 1];
            bgB += px[idx + 2];
            borderSamples++;
          }
        };

        for (let x = 0; x < outW; x++) {
          samplePixel(x, 0);
          samplePixel(x, outH - 1);
        }
        for (let y = 1; y < outH - 1; y++) {
          samplePixel(0, y);
          samplePixel(outW - 1, y);
        }

        const avgBgR = borderSamples > 0 ? bgR / borderSamples : 215;
        const avgBgG = borderSamples > 0 ? bgG / borderSamples : 205;
        const avgBgB = borderSamples > 0 ? bgB / borderSamples : 190;
        const bgLum = 0.299 * avgBgR + 0.587 * avgBgG + 0.114 * avgBgB;

        const totalPixels = outW * outH;
        const visited = new Uint8Array(totalPixels);
        const queue = new Int32Array(totalPixels);
        let head = 0;
        let tail = 0;

        const isBgCandidate = (pIdx: number) => {
          const bIdx = pIdx * 4;
          if (px[bIdx + 3] < 15) return true;
          const r = px[bIdx];
          const g = px[bIdx + 1];
          const b = px[bIdx + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const distToBorderBg = Math.sqrt(
            (r - avgBgR) * (r - avgBgR) +
              (g - avgBgG) * (g - avgBgG) +
              (b - avgBgB) * (b - avgBgB)
          );
          return distToBorderBg < 68 || lum > Math.max(185, bgLum - 35);
        };

        const enqueue = (x: number, y: number) => {
          if (x < 0 || x >= outW || y < 0 || y >= outH) return;
          const pIdx = y * outW + x;
          if (visited[pIdx]) return;
          if (isBgCandidate(pIdx)) {
            visited[pIdx] = 1;
            queue[tail++] = pIdx;
          }
        };

        for (let x = 0; x < outW; x++) {
          enqueue(x, 0);
          enqueue(x, outH - 1);
        }
        for (let y = 1; y < outH - 1; y++) {
          enqueue(0, y);
          enqueue(outW - 1, y);
        }

        while (head < tail) {
          const cur = queue[head++];
          const cx = cur % outW;
          const cy = (cur - cx) / outW;
          enqueue(cx + 1, cy);
          enqueue(cx - 1, cy);
          enqueue(cx, cy + 1);
          enqueue(cx, cy - 1);
        }

        for (let pIdx = 0; pIdx < totalPixels; pIdx++) {
          const bIdx = pIdx * 4;
          if (visited[pIdx]) {
            px[bIdx + 3] = 0;
          } else if (px[bIdx + 3] > 0) {
            const r = px[bIdx];
            const g = px[bIdx + 1];
            const b = px[bIdx + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const distToBorderBg = Math.sqrt(
              (r - avgBgR) * (r - avgBgR) +
                (g - avgBgG) * (g - avgBgG) +
                (b - avgBgB) * (b - avgBgB)
            );
            if (lum > 195 || (distToBorderBg < 42 && lum > 140)) {
              px[bIdx + 3] = 0;
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function safeSetLocalStorage(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function getTodayIso(): string {
  if (typeof window === 'undefined') return '';
  return new Date().toISOString().split('T')[0];
}

function mergePatientLists(
  cloudList: PatientLabRecord[],
  localList: PatientLabRecord[]
): PatientLabRecord[] {
  const byKey = new Map<string, PatientLabRecord>();
  for (const item of localList) {
    if (!item) continue;
    const key = String(item.id || item.reg_no);
    byKey.set(key, item);
  }
  for (const item of cloudList) {
    if (!item) continue;
    const key = String(item.id || item.reg_no);
    byKey.set(key, item);
  }
  return Array.from(byKey.values()).sort((a, b) =>
    String(b.created_at || b.visit_date || '').localeCompare(
      String(a.created_at || a.visit_date || '')
    )
  );
}

export default function ClientLabPortal() {
  const router = useRouter();

  const [authChecking, setAuthChecking] = useState(true);
  const [liveSyncStatus, setLiveSyncStatus] = useState<LiveSyncStatus>('connecting');
  const [activeTab, setActiveTab] = useState<LabViewTab>('enrollment');
  const [showPackageListView, setShowPackageListView] = useState(false);
  const [referralSubView, setReferralSubView] = useState<'referrals' | 'income'>('referrals');

  const [dismissedExpiryWarningForDate, setDismissedExpiryWarningForDate] =
    useState<string>('');

  const [expandedSummaryPatientId, setExpandedSummaryPatientId] = useState<string | null>(
    null
  );
  const [collapsedHistoryDates, setCollapsedHistoryDates] = useState<Record<string, boolean>>({});

  const [openReportMenuId, setOpenReportMenuId] = useState<string | null>(null);
  const [openBillMenuId, setOpenBillMenuId] = useState<string | null>(null);
  const [openBarcodeTokenMenuId, setOpenBarcodeTokenMenuId] = useState<string | null>(null);
  const [openEditDeleteMenuId, setOpenEditDeleteMenuId] = useState<string | null>(null);
  const [openHistoryReportMenuId, setOpenHistoryReportMenuId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const [labId, setLabId] = useState<string | null>(null);
  const [labUsername, setLabUsername] = useState<string>('');
  const [planTier, setPlanTier] = useState<'starter' | 'pro'>('starter');
  const [isPlanDeactivated, setIsPlanDeactivated] = useState<boolean>(false);
  const [, setMachineInterfacingUnlocked] = useState<boolean>(false);
  const [labMonthlyLimit, setLabMonthlyLimit] = useState<number>(500);
  const [extraPatientCredits, setExtraPatientCredits] = useState<number>(0);

  const [monthlyBilledCountsMap, setMonthlyBilledCountsMap] = useState<Record<string, number>>(
    {}
  );

  const [labProfile, setLabProfile] = useState<LabBrandingConfig>({
    lab_name: 'DRN DIAGNOSTIC LABORATORY',
    print_lab_name: 'DRN DIAGNOSTIC LABORATORY',
    lab_name_font: 'Arial, Helvetica, sans-serif',
    lab_name_color: '#1e3a8a',
    address: 'JTS Complex, MM Hills Main Road, Cowdalli - 571320',
    phone: '',
    email: '',
    logo_url: '',
    iso_logo_url: '',
    timings_mon_sat: '7:30 AM – 8:30 PM',
    timings_sunday: '8:00 AM – 1:00 PM',
    tech_name: '',
    tech_signature_url: '',
    pathologist_name: '',
    pathologist_signature_url: '',
    microbiologist_name: '',
    microbiologist_signature_url: '',
    biochemist_name: '',
    biochemist_signature_url: '',
  });
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState<string | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);

  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [rechargeTier, setRechargeTier] = useState<'starter' | 'pro' | 'credits'>('starter');
  const [selectedPackDays, setSelectedPackDays] = useState<30 | 90 | 180 | 365>(30);
  const [utrInput, setUtrInput] = useState('');
  const [submittingUtr, setSubmittingUtr] = useState(false);

  const [b2bPartners, setB2BPartners] = useState<B2BPartner[]>([]);

  const [customTests, setCustomTests] = useState<DiagnosticTestItem[]>([]);
  const [customPackages, setCustomPackages] = useState<MasterHealthPackage[]>([]);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [testOverrides, setTestOverrides] = useState<
    Record<string, { name?: string; price?: number; parameters?: TestParameter[] }>
  >({});
  const [deletedTestIds, setDeletedTestIds] = useState<string[]>([]);
  const [favoriteTestIds, setFavoriteTestIds] = useState<string[]>([
    'HEM-001',
    'HEM-002',
    'BIO-001',
    'BIO-004',
    'BIO-005',
    'BIO-006',
    'BIO-007',
    'HOR-001',
    'SER-001',
    'PAT-001',
  ]);
  const [showAddPanelModal, setShowAddPanelModal] = useState(false);
  const [newPanelName, setNewPanelName] = useState('');
  const [newPanelCode, setNewPanelCode] = useState('');
  const [newPanelDept, setNewPanelDept] = useState<string>('Biochemistry');
  const [newPanelPrice, setNewPanelPrice] = useState('450');
  const [newPanelSample, setNewPanelSample] = useState('Serum');
  const [newPanelParams, setNewPanelParams] = useState(
    'Parameter 1 | mg/dL | 70 - 110 | 70 | 110\nParameter 2 | U/L | 0 - 40 | 0 | 40'
  );
  const [editPriceTestId, setEditPriceTestId] = useState('');
  const [editPriceValue, setEditPriceValue] = useState('');
  const [editPanelNameInput, setEditPanelNameInput] = useState('');
  const [editPanelParamsDraft, setEditPanelParamsDraft] = useState<TestParameter[]>([]);
  const [confirmDeleteParamIdx, setConfirmDeleteParamIdx] = useState<number | null>(null);
  const [confirmDeletePanel, setConfirmDeletePanel] = useState(false);

  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgMrp, setNewPkgMrp] = useState('1500');
  const [newPkgOfferPrice, setNewPkgOfferPrice] = useState('999');
  const [newPkgDesc, setNewPkgDesc] = useState('');
  const [newPkgTestCodesInput, setNewPkgTestCodesInput] = useState('CBC, FBS, LFT, KFT, TSH');

  const [todayStr, setTodayStr] = useState<string>('');
  const [currentMonthKey, setCurrentMonthKey] = useState<string>('');
  const [visitDate, setVisitDate] = useState<string>('');
  const [title, setTitle] = useState('Mr.');
  const [titleManuallyEdited, setTitleManuallyEdited] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('');
  const [ageUnit, setAgeUnit] = useState('Years');
  const [gender, setGender] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [referringDoctor, setReferringDoctor] = useState('Self');
  const [showDoctorChart, setShowDoctorChart] = useState(false);
  const [savedDoctorsList, setSavedDoctorsList] = useState<string[]>([]);
  const [patientType, setPatientType] = useState<'Walk-In' | 'B2B'>('Walk-In');
  const [selectedB2BId, setSelectedB2BId] = useState('');
  const [selectedPatientIdForBilling, setSelectedPatientIdForBilling] = useState<string>('');

  const [showBillCalcModal, setShowBillCalcModal] = useState(false);
  const [calcSearch, setCalcSearch] = useState('');
  const [calcSelectedTests, setCalcSelectedTests] = useState<BilledTestItem[]>([]);
  const [calcDiscount, setCalcDiscount] = useState('0');

  const [testSearch, setTestSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedTests, setSelectedTests] = useState<BilledTestItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState<string>('0');
  const [paidAmount, setPaidAmount] = useState<string>('0');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Card' | 'B2B Credit'>('Cash');

  const [patients, setPatients] = useState<PatientLabRecord[]>([]);
  const [historyDateFilter, setHistoryDateFilter] = useState<string>('');
  const [historySearch, setHistorySearch] = useState<string>('');

  const [activeResultPatient, setActiveResultPatient] = useState<PatientLabRecord | null>(null);
  const [draftResults, setDraftResults] = useState<Record<string, string>>({});
  const [sampleStatusDraft, setSampleStatusDraft] =
    useState<PatientLabRecord['sample_status']>('Report Ready');
  const [machinePortText, setMachinePortText] = useState('');

  const [editingPatient, setEditingPatient] = useState<PatientLabRecord | null>(null);
  const [editPatTitle, setEditPatTitle] = useState('Mr.');
  const [editPatName, setEditPatName] = useState('');
  const [editPatAge, setEditPatAge] = useState('');
  const [editPatAgeUnit, setEditPatAgeUnit] = useState('Years');
  const [editPatGender, setEditPatGender] = useState('Male');
  const [editPatPhone, setEditPatPhone] = useState('');
  const [editPatAddress, setEditPatAddress] = useState('');
  const [editPatDoctor, setEditPatDoctor] = useState('Self');

  const [cancellingPatient, setCancellingPatient] = useState<PatientLabRecord | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [whatsappSharePatient, setWhatsappSharePatient] = useState<PatientLabRecord | null>(
    null
  );

  const allPackages: MasterHealthPackage[] = useMemo(
    () => [...customPackages, ...MASTER_HEALTH_PACKAGES],
    [customPackages]
  );

  const catalogTests: DiagnosticTestItem[] = useMemo(() => {
    const deletedSet = new Set(deletedTestIds);
    const merged = [...ALL_DIAGNOSTIC_TESTS, ...customTests].filter(
      (t) => !deletedSet.has(t.id)
    );
    return merged.map((t) => {
      const ov = testOverrides[t.id];
      const overridePrice =
        ov?.price !== undefined
          ? ov.price
          : priceOverrides[t.id] !== undefined
          ? priceOverrides[t.id]
          : t.price;
      return {
        ...t,
        name: ov?.name ? ov.name : t.name,
        price: overridePrice,
        parameters: ov?.parameters !== undefined ? ov.parameters : t.parameters,
      };
    });
  }, [customTests, priceOverrides, testOverrides, deletedTestIds]);

  const doctorChartOptions = useMemo(() => {
    const seen = new Set<string>(['self']);
    const list: string[] = ['Self'];
    for (const d of savedDoctorsList) {
      const clean = d.trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push(clean);
      }
    }
    for (const p of patients) {
      const clean = (p.referring_doctor || '').trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push(clean);
      }
    }
    return list;
  }, [savedDoctorsList, patients]);

  function applyLabRecordToState(recordObj: any) {
    const normalized = normalizeLabMonthlyUsage(recordObj);
    const { resolvedTier, isInactivePlan, machineInterfacingEnabled } =
      resolveLabPlanAndInterfacing(normalized);

    setPlanTier(resolvedTier);
    setIsPlanDeactivated(isInactivePlan);
    setMachineInterfacingUnlocked(machineInterfacingEnabled);
    safeSetLocalStorage('drn_lab_plan_tier', resolvedTier);
    safeSetLocalStorage(
      'drn_machine_interface_active',
      machineInterfacingEnabled ? '1' : '0'
    );

    const mLim = Number(
      normalized.monthly_limit ?? normalized.monthly_patient_limit ?? 500
    );
    if (!Number.isNaN(mLim) && mLim > 0) {
      setLabMonthlyLimit(mLim);
      safeSetLocalStorage('drn_lab_monthly_limit', String(mLim));
    }

    const extCreds = Number(
      normalized.extra_credits ?? normalized.extra_patient_credits ?? 0
    );
    if (!Number.isNaN(extCreds)) {
      setExtraPatientCredits(Math.max(0, extCreds));
      safeSetLocalStorage('drn_lab_extra_credits', String(Math.max(0, extCreds)));
    }

    const nextExpiry =
      normalized.expiry_date || normalized.subscription_ends_at || null;
    setSubscriptionEndsAt(nextExpiry);
    setDismissedExpiryWarningForDate('');

    if (normalized.id) {
      setLabId(String(normalized.id));
    }
    if (normalized.username) {
      setLabUsername(String(normalized.username).trim().toLowerCase());
    }
    if (normalized.lab_name) {
      setLabProfile((prev) => ({
        ...prev,
        lab_name: normalized.lab_name,
        print_lab_name: normalized.lab_name,
      }));
    }

    safeSetLocalStorage('drn_active_lab', JSON.stringify(normalized));
  }

  async function syncPatientsToCloud(
    records: PatientLabRecord[],
    explicitLabId?: string | null,
    explicitUsername?: string
  ) {
    if (!records || records.length === 0) return;
    const activeLocal =
      typeof window !== 'undefined'
        ? JSON.parse(localStorage.getItem('drn_active_lab') || 'null')
        : null;
    const effectiveLabId = String(
      explicitLabId || labId || activeLocal?.id || 'default-lab'
    ).trim();
    const effectiveUser = String(
      explicitUsername ||
        labUsername ||
        activeLocal?.username ||
        activeLocal?.email ||
        ''
    )
      .trim()
      .toLowerCase();

    try {
      const supabase = getSupabase();
      const nowIso = new Date().toISOString();
      const rows = records.map((p) => ({
        id: String(p.id),
        lab_id: effectiveLabId,
        lab_username: effectiveUser,
        reg_no: p.reg_no,
        visit_date: p.visit_date,
        patient_name: p.patient_name,
        payload: p,
        is_cancelled: Boolean(p.is_cancelled),
        created_at: p.created_at || nowIso,
        updated_at: nowIso,
      }));
      const { error } = await supabase
        .from('lab_patients')
        .upsert(rows, { onConflict: 'id' });

      if (error) {
        console.error('Supabase lab_patients upsert failed:', error.message);
        setLiveSyncStatus('reconnecting');
        setStatusBanner({
          type: 'err',
          text: `Cloud sync failed: ${error.message}. Saved on this device only.`,
        });
      }
    } catch (err: any) {
      console.error('Cloud sync exception:', err);
      setLiveSyncStatus('reconnecting');
    }
  }

  async function fetchPatientsFromCloud(
    effectiveLabId?: string | null,
    effectiveUsername?: string
  ): Promise<PatientLabRecord[]> {
    try {
      const supabase = getSupabase();
      const cleanId = String(effectiveLabId || '').trim();
      const cleanUser = String(effectiveUsername || '').trim().toLowerCase();
      let query = supabase
        .from('lab_patients')
        .select('*')
        .order('updated_at', { ascending: false });

      if (cleanId && cleanUser) {
        query = query.or(
          `lab_id.eq.${cleanId},lab_username.eq.${cleanUser}`
        );
      } else if (cleanId) {
        query = query.eq('lab_id', cleanId);
      } else if (cleanUser) {
        query = query.eq('lab_username', cleanUser);
      }

      const { data, error } = await query;
      if (error) {
        console.error('Supabase lab_patients fetch failed:', error.message);
        setLiveSyncStatus('reconnecting');
        return [];
      }
      if (!Array.isArray(data)) return [];

      const parsed: PatientLabRecord[] = [];
      for (const row of data) {
        if (row?.payload && typeof row.payload === 'object') {
          const rec = row.payload as PatientLabRecord;
          parsed.push({
            ...rec,
            is_cancelled: Boolean(row.is_cancelled ?? rec.is_cancelled),
          });
        }
      }
      return parsed;
    } catch (err) {
      console.error('Cloud fetch exception:', err);
      return [];
    }
  }

  useEffect(() => {
    if (titleManuallyEdited && !/^dr\.?\s/i.test(patientName.trim())) {
      return;
    }
    const autoT = detectAutoTitle(gender, age, ageUnit, patientName);
    setTitle(autoT);
  }, [gender, age, ageUnit, patientName, titleManuallyEdited]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hasActiveLabObj = Boolean(localStorage.getItem('drn_active_lab'));
    const hasSessionFlag = sessionStorage.getItem('drn_lab_session_active') === '1';
    const hasRoleCookie = document.cookie.includes('drn_role=lab');

    if (!hasActiveLabObj || (!hasSessionFlag && !hasRoleCookie)) {
      router.replace('/');
      return;
    }

    setAuthChecking(false);
    const iso = getTodayIso();
    setTodayStr(iso);
    setVisitDate(iso);
    setCurrentMonthKey(iso.slice(0, 7));
    void initLabPortal();

    const handlePlanSyncEvent = (ev: Event) => {
      if (typeof window === 'undefined') return;
      try {
        const customEv = ev as CustomEvent;
        if (customEv?.detail && typeof customEv.detail === 'object') {
          applyLabRecordToState(customEv.detail);
          return;
        }
        const rawActive = localStorage.getItem('drn_active_lab');
        const allSaasLabs = JSON.parse(localStorage.getItem('drn_saas_labs') || '[]');
        if (rawActive) {
          let activeObj = JSON.parse(rawActive);
          if (Array.isArray(allSaasLabs)) {
            const latestAdminRow = allSaasLabs.find(
              (l: any) =>
                (l.id && activeObj.id && String(l.id) === String(activeObj.id)) ||
                (l.username &&
                  activeObj.username &&
                  String(l.username).toLowerCase() ===
                    String(activeObj.username).toLowerCase())
            );
            if (latestAdminRow) {
              activeObj = { ...latestAdminRow, id: latestAdminRow.id || activeObj.id };
            }
          }
          applyLabRecordToState(activeObj);
        }
      } catch {
        // Ignore sync error
      }
    };

    window.addEventListener('drn-lab-plan-updated', handlePlanSyncEvent);
    window.addEventListener('storage', handlePlanSyncEvent);
    return () => {
      window.removeEventListener('drn-lab-plan-updated', handlePlanSyncEvent);
      window.removeEventListener('storage', handlePlanSyncEvent);
    };
  }, [router]);

  useEffect(() => {
    if (authChecking || typeof window === 'undefined') return;

    const activeLocal = JSON.parse(localStorage.getItem('drn_active_lab') || 'null');
    const targetLabId = String(labId || activeLocal?.id || '').trim();
    const targetUser = String(
      labUsername || activeLocal?.username || activeLocal?.email || ''
    )
      .trim()
      .toLowerCase();

    if (!targetLabId && !targetUser) return;

    const supabase = getSupabase();
    setLiveSyncStatus('connecting');

    const channel = supabase
      .channel(`lab-patients-live-${targetLabId || targetUser}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'lab_patients',
        },
        (payload: any) => {
          const row = payload.new || payload.old;
          if (!row) return;

          const rowLabId = String(row.lab_id || '').trim();
          const rowUser = String(row.lab_username || '').trim().toLowerCase();
          const belongsToLab =
            (targetLabId && rowLabId === targetLabId) ||
            (targetUser && rowUser === targetUser);

          if (!belongsToLab) return;

          setPatients((prevList) => {
            let nextList: PatientLabRecord[];

            if (payload.eventType === 'DELETE') {
              const deletedId = String(payload.old?.id || '');
              nextList = prevList.filter((p) => String(p.id) !== deletedId);
            } else if (row?.payload && typeof row.payload === 'object') {
              const incoming: PatientLabRecord = {
                ...(row.payload as PatientLabRecord),
                is_cancelled: Boolean(
                  row.is_cancelled ?? row.payload.is_cancelled
                ),
              };
              nextList = mergePatientLists([incoming], prevList);
            } else {
              return prevList;
            }

            safeSetLocalStorage('drn_lab_patients_v1', JSON.stringify(nextList));
            return nextList;
          });
        }
      )
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          setLiveSyncStatus('live');
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setLiveSyncStatus('reconnecting');
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [authChecking, labId, labUsername]);

  useEffect(() => {
    if (authChecking || typeof window === 'undefined') return;

    const pullLatest = async () => {
      const activeLocal = JSON.parse(localStorage.getItem('drn_active_lab') || 'null');
      const targetLabId = String(labId || activeLocal?.id || '').trim();
      const targetUser = String(
        labUsername || activeLocal?.username || activeLocal?.email || ''
      )
        .trim()
        .toLowerCase();
      if (!targetLabId && !targetUser) return;

      const cloudPatients = await fetchPatientsFromCloud(targetLabId, targetUser);
      if (cloudPatients.length > 0) {
        setPatients((prev) => {
          const merged = mergePatientLists(cloudPatients, prev);
          safeSetLocalStorage('drn_lab_patients_v1', JSON.stringify(merged));
          return merged;
        });
      }
    };

    const onFocusOrOnline = () => {
      if (document.visibilityState === 'visible') {
        void pullLatest();
      }
    };

    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);
    document.addEventListener('visibilitychange', onFocusOrOnline);
    return () => {
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      document.removeEventListener('visibilitychange', onFocusOrOnline);
    };
  }, [authChecking, labId, labUsername]);

  function savePatientsList(nextList: PatientLabRecord[], changedPatient?: PatientLabRecord) {
    setPatients(nextList);
    safeSetLocalStorage('drn_lab_patients_v1', JSON.stringify(nextList));
    const recordsToSync = changedPatient ? [changedPatient] : nextList;
    void syncPatientsToCloud(recordsToSync);
  }

  function recordDoctorName(docName: string) {
    const clean = docName.trim();
    if (!clean || clean.toLowerCase() === 'self') return;
    if (!savedDoctorsList.some((d) => d.toLowerCase() === clean.toLowerCase())) {
      const nextDocs = [clean, ...savedDoctorsList];
      setSavedDoctorsList(nextDocs);
      safeSetLocalStorage('drn_saved_doctors_v1', JSON.stringify(nextDocs));
    }
  }

  async function syncB2BPartnersState(nextPartners: B2BPartner[]) {
    setB2BPartners(nextPartners);
    safeSetLocalStorage('drn_b2b_partners', JSON.stringify(nextPartners));
    const supabase = getSupabase();
    for (const partner of nextPartners) {
      if (partner.id && !partner.id.startsWith('local-')) {
        try {
          await supabase
            .from('b2b_partners')
            .update({ balance_due: Number(partner.balance_due || 0) })
            .eq('id', partner.id);
        } catch {
          // Ignore network error
        }
      }
    }
  }

  async function initLabPortal() {
    setLoading(true);
    let parsedPlatform: PlatformConfig = DEFAULT_PLATFORM_CONFIG;
    const supabase = getSupabase();
    try {
      let localBranding: Partial<LabBrandingConfig> = {};
      let localPatientsCached: PatientLabRecord[] = [];
      let resolvedUserId: string | null = null;
      let resolvedUsername = '';

      if (typeof window !== 'undefined') {
        const cachedPlatform = localStorage.getItem('drn_platform_settings_cache');
        if (cachedPlatform) {
          const parsed = JSON.parse(cachedPlatform);
          parsedPlatform = {
            ...DEFAULT_PLATFORM_CONFIG,
            ...parsed,
            plan_monthly_price:
              Number(parsed.plan_monthly_price) || DEFAULT_PLATFORM_CONFIG.plan_monthly_price,
            plan_quarterly_price:
              Number(parsed.plan_quarterly_price) || DEFAULT_PLATFORM_CONFIG.plan_quarterly_price,
            plan_halfyearly_price:
              Number(parsed.plan_halfyearly_price) ||
              DEFAULT_PLATFORM_CONFIG.plan_halfyearly_price,
            plan_yearly_price:
              Number(parsed.plan_yearly_price) || DEFAULT_PLATFORM_CONFIG.plan_yearly_price,
            starter_monthly_limit:
              Number(parsed.starter_monthly_limit) ||
              DEFAULT_PLATFORM_CONFIG.starter_monthly_limit,
            credit_pack_entries:
              Number(parsed.credit_pack_entries) || DEFAULT_PLATFORM_CONFIG.credit_pack_entries,
            credit_pack_price:
              Number(parsed.credit_pack_price) ?? DEFAULT_PLATFORM_CONFIG.credit_pack_price,
            pro_monthly_price:
              Number(parsed.pro_monthly_price) || DEFAULT_PLATFORM_CONFIG.pro_monthly_price,
            pro_quarterly_price:
              Number(parsed.pro_quarterly_price) || DEFAULT_PLATFORM_CONFIG.pro_quarterly_price,
            pro_halfyearly_price:
              Number(parsed.pro_halfyearly_price) || DEFAULT_PLATFORM_CONFIG.pro_halfyearly_price,
            pro_yearly_price:
              Number(parsed.pro_yearly_price) || DEFAULT_PLATFORM_CONFIG.pro_yearly_price,
          };
          setPlatformConfig(parsedPlatform);
        }

        const rawActiveLab = localStorage.getItem('drn_active_lab');
        const allSaasLabs = JSON.parse(localStorage.getItem('drn_saas_labs') || '[]');
        let activeLabObj = rawActiveLab ? JSON.parse(rawActiveLab) : null;
        if (activeLabObj && Array.isArray(allSaasLabs)) {
          const matchedFromAdmin = allSaasLabs.find(
            (l: any) =>
              (l.id && activeLabObj.id && String(l.id) === String(activeLabObj.id)) ||
              (l.username &&
                activeLabObj.username &&
                String(l.username).toLowerCase() === String(activeLabObj.username).toLowerCase())
          );
          if (matchedFromAdmin) {
            activeLabObj = { ...matchedFromAdmin, id: matchedFromAdmin.id || activeLabObj.id };
          }
        }

        if (activeLabObj) {
          applyLabRecordToState(activeLabObj);
          if (activeLabObj.id) resolvedUserId = String(activeLabObj.id);
          if (activeLabObj.username) {
            resolvedUsername = String(activeLabObj.username).trim().toLowerCase();
          }
        }

        const cachedBilledCounts = localStorage.getItem('drn_monthly_billed_counts_v1');
        if (cachedBilledCounts) {
          setMonthlyBilledCountsMap(JSON.parse(cachedBilledCounts));
        }

        const cachedDocs = localStorage.getItem('drn_saved_doctors_v1');
        if (cachedDocs) {
          setSavedDoctorsList(JSON.parse(cachedDocs));
        }

        const cachedPatients = localStorage.getItem('drn_lab_patients_v1');
        if (cachedPatients) {
          localPatientsCached = JSON.parse(cachedPatients);
          setPatients(localPatientsCached);
        }

        const cachedB2B = localStorage.getItem('drn_b2b_partners');
        if (cachedB2B) setB2BPartners(JSON.parse(cachedB2B));

        const cachedCustomTests = localStorage.getItem('drn_custom_tests');
        if (cachedCustomTests) setCustomTests(JSON.parse(cachedCustomTests));

        const cachedCustomPkgs = localStorage.getItem('drn_custom_blood_packages');
        if (cachedCustomPkgs) setCustomPackages(JSON.parse(cachedCustomPkgs));

        const cachedOverrides = localStorage.getItem('drn_price_overrides');
        if (cachedOverrides) setPriceOverrides(JSON.parse(cachedOverrides));

        const cachedTestOverrides = localStorage.getItem('drn_test_overrides_v1');
        if (cachedTestOverrides) setTestOverrides(JSON.parse(cachedTestOverrides));

        const cachedDeletedTestIds = localStorage.getItem('drn_deleted_test_ids_v1');
        if (cachedDeletedTestIds) setDeletedTestIds(JSON.parse(cachedDeletedTestIds));

        const cachedBranding = localStorage.getItem('drn_lab_branding_v1');
        if (cachedBranding) {
          localBranding = JSON.parse(cachedBranding);
          setLabProfile((prev) => ({ ...prev, ...localBranding }));
        }
      }

      const { data: platformRow } = await supabase
        .from('platform_settings')
        .select('*')
        .eq('id', 'global')
        .maybeSingle();

      if (platformRow) {
        const normalized: PlatformConfig = {
          upi_id: platformRow.upi_id || DEFAULT_PLATFORM_CONFIG.upi_id,
          merchant_name: platformRow.merchant_name || DEFAULT_PLATFORM_CONFIG.merchant_name,
          qr_image_url: platformRow.qr_image_url || null,
          plan_monthly_price: Number(platformRow.plan_monthly_price) || 499,
          plan_quarterly_price: Number(platformRow.plan_quarterly_price) || 1299,
          plan_halfyearly_price: Number(platformRow.plan_halfyearly_price) || 2499,
          plan_yearly_price: Number(platformRow.plan_yearly_price) || 4499,
          starter_monthly_limit: Number(platformRow.starter_monthly_limit) || 500,
          credit_pack_entries: Number(platformRow.credit_pack_entries) || 100,
          credit_pack_price: Number(platformRow.credit_pack_price) ?? 100,
          pro_monthly_price: Number(platformRow.pro_monthly_price) || 799,
          pro_quarterly_price: Number(platformRow.pro_quarterly_price) || 2199,
          pro_halfyearly_price: Number(platformRow.pro_halfyearly_price) || 4199,
          pro_yearly_price: Number(platformRow.pro_yearly_price) || 7499,
        };
        parsedPlatform = normalized;
        setPlatformConfig(normalized);
        safeSetLocalStorage('drn_platform_settings_cache', JSON.stringify(normalized));
      }

      const { data: authData } = await supabase.auth.getUser();
      const activeLocalLab =
        typeof window !== 'undefined'
          ? JSON.parse(localStorage.getItem('drn_active_lab') || 'null')
          : null;
      const userId = authData?.user?.id || activeLocalLab?.id || resolvedUserId || null;
      const userUsername =
        activeLocalLab?.username || activeLocalLab?.email || resolvedUsername || '';
      if (userId) setLabId(String(userId));
      if (userUsername) setLabUsername(String(userUsername).trim().toLowerCase());

      let effectiveLookupId = userId;

      if (userId || userUsername) {
        let labsTableData: any = null;
        if (userId) {
          const byIdRes = await supabase
            .from('labs')
            .select('*')
            .eq('id', userId)
            .maybeSingle();
          labsTableData = byIdRes.data;
        }
        if (!labsTableData && userUsername) {
          const byUserRes = await supabase
            .from('labs')
            .select('*')
            .ilike('username', String(userUsername))
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          labsTableData = byUserRes.data;
        }

        effectiveLookupId = labsTableData?.id || userId;
        const { data: profileTableData } =
          effectiveLookupId && !String(effectiveLookupId).startsWith('LAB-')
            ? await supabase
                .from('lab_profiles')
                .select('*')
                .eq('id', effectiveLookupId)
                .maybeSingle()
            : { data: null };

        const combined = labsTableData
          ? { ...(profileTableData || {}), ...labsTableData }
          : null;

        if (combined && (combined.lab_name || combined.id)) {
          applyLabRecordToState(combined);
          window.dispatchEvent(
            new CustomEvent('drn-lab-plan-updated', { detail: combined })
          );

          setLabProfile((prev) => ({
            ...prev,
            lab_name: localBranding.lab_name || combined.lab_name || prev.lab_name,
            print_lab_name:
              localBranding.print_lab_name ||
              combined.print_lab_name ||
              combined.lab_name ||
              prev.print_lab_name,
            lab_name_font:
              localBranding.lab_name_font || combined.lab_name_font || prev.lab_name_font,
            lab_name_color:
              localBranding.lab_name_color || combined.lab_name_color || prev.lab_name_color,
            address: localBranding.address || combined.address || prev.address,
            phone: localBranding.phone || combined.phone || prev.phone,
            email: localBranding.email || combined.email || prev.email,
            logo_url: localBranding.logo_url || combined.logo_url || prev.logo_url,
            iso_logo_url: localBranding.iso_logo_url || combined.iso_logo_url || prev.iso_logo_url,
            timings_mon_sat:
              localBranding.timings_mon_sat || combined.timings_mon_sat || prev.timings_mon_sat,
            timings_sunday:
              localBranding.timings_sunday || combined.timings_sunday || prev.timings_sunday,
            tech_name: localBranding.tech_name || combined.tech_name || prev.tech_name,
            tech_signature_url:
              localBranding.tech_signature_url ||
              combined.tech_signature_url ||
              prev.tech_signature_url,
            pathologist_name:
              localBranding.pathologist_name ||
              combined.pathologist_name ||
              prev.pathologist_name,
            pathologist_signature_url:
              localBranding.pathologist_signature_url ||
              combined.pathologist_signature_url ||
              prev.pathologist_signature_url,
            microbiologist_name:
              localBranding.microbiologist_name ||
              combined.microbiologist_name ||
              prev.microbiologist_name,
            microbiologist_signature_url:
              localBranding.microbiologist_signature_url ||
              combined.microbiologist_signature_url ||
              prev.microbiologist_signature_url,
            biochemist_name:
              localBranding.biochemist_name || combined.biochemist_name || prev.biochemist_name,
            biochemist_signature_url:
              localBranding.biochemist_signature_url ||
              combined.biochemist_signature_url ||
              prev.biochemist_signature_url,
          }));
        }

        if (effectiveLookupId && !String(effectiveLookupId).startsWith('LAB-')) {
          const { data: b2bRows } = await supabase
            .from('b2b_partners')
            .select('*')
            .order('created_at', { ascending: false });
          if (b2bRows && b2bRows.length > 0) {
            setB2BPartners(b2bRows);
            safeSetLocalStorage('drn_b2b_partners', JSON.stringify(b2bRows));
          }
        }
      }

      const cloudPatients = await fetchPatientsFromCloud(
        effectiveLookupId,
        userUsername
      );
      const mergedPatients = mergePatientLists(cloudPatients, localPatientsCached);
      setPatients(mergedPatients);
      safeSetLocalStorage('drn_lab_patients_v1', JSON.stringify(mergedPatients));

      const cloudIds = new Set(cloudPatients.map((c) => String(c.id)));
      const localOnly = localPatientsCached.filter(
        (lp) => !cloudIds.has(String(lp.id))
      );
      if (localOnly.length > 0) {
        void syncPatientsToCloud(localOnly, effectiveLookupId, userUsername);
      }
    } catch (err) {
      console.error('Portal init error:', err);
    } finally {
      setLoading(false);
    }
  }

  const remainingDays = useMemo(() => {
    if (!subscriptionEndsAt) return 0;
    const baseToday = todayStr || getTodayIso();
    if (!baseToday) return 0;
    const todayMidnight = new Date(`${baseToday}T00:00:00`).getTime();
    const expiryDateOnly = String(subscriptionEndsAt).split('T')[0];
    const expiryMidnight = new Date(`${expiryDateOnly}T00:00:00`).getTime();
    if (Number.isNaN(expiryMidnight)) return 0;
    return Math.ceil((expiryMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
  }, [subscriptionEndsAt, todayStr]);

  const isSubscriptionExpired = isPlanDeactivated || remainingDays <= 0;
  const showDismissibleExpiryReminder =
    !isSubscriptionExpired &&
    remainingDays >= 1 &&
    remainingDays <= 7 &&
    dismissedExpiryWarningForDate !== todayStr;

  const activeMonthKey = currentMonthKey || todayStr.slice(0, 7);

  const todaysPatients = useMemo(
    () => (todayStr ? patients.filter((p) => p.visit_date === todayStr && !p.is_cancelled) : []),
    [patients, todayStr]
  );

  const monthlyPatientsCount = useMemo(() => {
    const billedForMonth = patients.filter(
      (p) =>
        (p.visit_date || '').slice(0, 7) === activeMonthKey &&
        Array.isArray(p.tests) &&
        p.tests.length > 0
    ).length;
    const storedHighWater = Number(monthlyBilledCountsMap[activeMonthKey] || 0);
    return Math.max(billedForMonth, storedHighWater);
  }, [patients, activeMonthKey, monthlyBilledCountsMap]);

  const baseMonthlyAllowance =
    labMonthlyLimit > 0 ? labMonthlyLimit : platformConfig.starter_monthly_limit;
  const remainingBaseThisMonth = Math.max(0, baseMonthlyAllowance - monthlyPatientsCount);
  const remainingExtraCredits = Math.max(0, extraPatientCredits);
  const totalRemainingCredits = remainingBaseThisMonth + remainingExtraCredits;
  const totalMonthlyAllowance = baseMonthlyAllowance + remainingExtraCredits;

  const isMonthlyQuotaReached = planTier === 'starter' && totalRemainingCredits <= 0;

  function openUpgradeModal(targetTier: 'starter' | 'pro' | 'credits' = 'credits') {
    setRechargeTier(targetTier);
    setShowRechargeModal(true);
  }

  function handleSelectB2BMode() {
    if (planTier !== 'pro') {
      setPatientType('Walk-In');
      openUpgradeModal('pro');
      setStatusBanner({
        type: 'err',
        text: 'B2B Partner billing is available on the Pro Lab plan. Upgrade to Pro Lab to unlock B2B.',
      });
      return;
    }
    setPatientType('B2B');
  }

  const matchingReturningPatients = useMemo(() => {
    const qName = patientName.trim().toLowerCase();
    const qPhone = phone.trim();
    if (!qName && qPhone.length < 4) return [];
    return patients
      .filter((p) => !p.is_cancelled)
      .filter((p) => {
        const phoneMatch = qPhone.length >= 4 && (p.phone || '').includes(qPhone);
        const nameMatch = qName.length >= 2 && p.patient_name.toLowerCase().includes(qName);
        return phoneMatch || nameMatch;
      })
      .slice(0, 4);
  }, [patients, patientName, phone]);

  function applyReturningPatient(p: PatientLabRecord) {
    setTitleManuallyEdited(true);
    setTitle(p.title || 'Mr.');
    setPatientName(p.patient_name);
    setAge(p.age);
    setAgeUnit(p.age_unit || 'Years');
    setGender(p.gender || 'Male');
    setPhone(p.phone || '');
    setAddress(p.address || '');
    setReferringDoctor(p.referring_doctor || 'Self');
    if (p.patient_type === 'B2B' && planTier === 'pro') {
      setPatientType('B2B');
      if (p.b2b_partner_id) setSelectedB2BId(p.b2b_partner_id);
    } else {
      setPatientType('Walk-In');
    }
    setStatusBanner({
      type: 'ok',
      text: `Loaded returning patient "${p.patient_name}" (${p.reg_no}). Past results available for comparison!`,
    });
  }

  function handleResetEnrollmentForm() {
    setVisitDate(getTodayIso());
    setTitle('Mr.');
    setTitleManuallyEdited(false);
    setPatientName('');
    setAge('');
    setAgeUnit('Years');
    setGender('');
    setPhone('');
    setAddress('');
    setReferringDoctor('Self');
    setShowDoctorChart(false);
    setPatientType('Walk-In');
    setSelectedB2BId('');
    setStatusBanner(null);
  }

  function handleEnrollAndProceedToBilling(e: React.FormEvent) {
    e.preventDefault();

    if (isSubscriptionExpired) {
      openUpgradeModal(planTier === 'pro' ? 'pro' : 'starter');
      return;
    }

    if (!patientName.trim()) {
      setStatusBanner({ type: 'err', text: 'Patient Full Name is required before Billing.' });
      return;
    }
    if (!age.trim() || Number(age) < 0) {
      setStatusBanner({ type: 'err', text: 'Patient Age is required before Billing.' });
      return;
    }
    if (!gender.trim()) {
      setStatusBanner({ type: 'err', text: 'Patient Gender is required before Billing.' });
      return;
    }

    if (isMonthlyQuotaReached) {
      openUpgradeModal('credits');
      setStatusBanner({
        type: 'err',
        text: `Simple Lab monthly quota reached (${monthlyPatientsCount}/${totalMonthlyAllowance}). Buy extra credits (${platformConfig.credit_pack_entries} entries for ₹${platformConfig.credit_pack_price}) or upgrade to Pro Lab.`,
      });
      return;
    }

    const activePatientType: 'Walk-In' | 'B2B' =
      patientType === 'B2B' && planTier === 'pro' ? 'B2B' : 'Walk-In';

    const regCode = `DRN-${String(patients.length + 1).padStart(4, '0')}-${Math.floor(
      100 + Math.random() * 900
    )}`;
    const partnerObj = b2bPartners.find((b) => b.id === selectedB2BId);
    const docName = referringDoctor.trim() || 'Self';
    recordDoctorName(docName);

    const nowIso = new Date().toISOString();
    const newRecord: PatientLabRecord = {
      id: `pat-${Date.now()}`,
      reg_no: regCode,
      visit_date: visitDate || getTodayIso(),
      sample_collected_at: nowIso,
      title,
      patient_name: patientName.trim(),
      age: age.trim(),
      age_unit: ageUnit,
      gender,
      phone: phone.trim(),
      address: address.trim(),
      referring_doctor: docName,
      doctor_commission_rate: 0,
      patient_type: activePatientType,
      b2b_partner_id: activePatientType === 'B2B' ? partnerObj?.id : undefined,
      b2b_partner_name: activePatientType === 'B2B' ? partnerObj?.partner_name : undefined,
      sample_status: 'Sample Collected',
      tests: [],
      subtotal: 0,
      discount: 0,
      net_payable: 0,
      paid_amount: 0,
      balance_due: 0,
      payment_mode: activePatientType === 'B2B' ? 'B2B Credit' : 'Cash',
      payment_status: 'Pending / Credit',
      results: {},
      results_entered: false,
      is_cancelled: false,
      created_at: nowIso,
    };

    const nextPatients = [newRecord, ...patients];
    savePatientsList(nextPatients, newRecord);
    setSelectedPatientIdForBilling(newRecord.id);
    setSelectedTests([]);
    setDiscountAmount('0');
    setPaidAmount('0');
    setPatientName('');
    setAge('');
    setGender('');
    setPhone('');
    setAddress('');
    setTitleManuallyEdited(false);
    setShowPackageListView(false);
    setActiveTab('billing');
    setStatusBanner({
      type: 'ok',
      text: `Enrolled ${newRecord.title} ${newRecord.patient_name} (${newRecord.reg_no}) — Select tests to generate bill.`,
    });
  }

  function handleAddMoreTestsForPatient(patient: PatientLabRecord) {
    setSelectedPatientIdForBilling(patient.id);
    setSelectedTests([...(patient.tests || [])]);
    setDiscountAmount(String(patient.discount || 0));
    setPaidAmount(String(patient.paid_amount || 0));
    setPaymentMode(patient.payment_mode || 'Cash');
    setShowPackageListView(false);
    setActiveTab('billing');
    setStatusBanner({
      type: 'ok',
      text: `Loaded ${patient.title} ${patient.patient_name} (${patient.reg_no}) — Add more tests and save bill.`,
    });
  }

  function openEditPatientModal(patient: PatientLabRecord) {
    setEditingPatient(patient);
    setEditPatTitle(patient.title || 'Mr.');
    setEditPatName(patient.patient_name || '');
    setEditPatAge(patient.age || '');
    setEditPatAgeUnit(patient.age_unit || 'Years');
    setEditPatGender(patient.gender || 'Male');
    setEditPatPhone(patient.phone || '');
    setEditPatAddress(patient.address || '');
    setEditPatDoctor(patient.referring_doctor || 'Self');
  }

  function handleSaveEditedPatient(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPatient || !editPatName.trim()) return;
    const cleanDoc = editPatDoctor.trim() || 'Self';
    recordDoctorName(cleanDoc);
    let updatedRec: PatientLabRecord | undefined;
    const updatedList = patients.map((p) => {
      if (p.id === editingPatient.id) {
        updatedRec = {
          ...p,
          title: editPatTitle,
          patient_name: editPatName.trim(),
          age: editPatAge.trim() || p.age,
          age_unit: editPatAgeUnit,
          gender: editPatGender,
          phone: editPatPhone.trim(),
          address: editPatAddress.trim(),
          referring_doctor: cleanDoc,
        };
        return updatedRec;
      }
      return p;
    });
    savePatientsList(updatedList, updatedRec);
    setEditingPatient(null);
    setStatusBanner({
      type: 'ok',
      text: `Updated patient details for ${editPatName.trim()} (${editingPatient.reg_no}).`,
    });
  }

  async function openWhatsAppLinkShare(patient: PatientLabRecord) {
    let token = (patient as PatientLabRecord & { report_token?: string }).report_token;

    try {
      const supabase = getSupabase();
      if (!token) {
        const { data: row } = await supabase
          .from('lab_patients')
          .select('report_token')
          .eq('id', String(patient.id))
          .maybeSingle();

        token = row?.report_token || crypto.randomUUID();
        await supabase
          .from('lab_patients')
          .update({ report_token: token })
          .eq('id', String(patient.id));
      }
    } catch {
      // Fallback to direct PDF share if offline
    }

    if (token && typeof window !== 'undefined') {
      const baseUrl = window.location.origin;
      const reportUrl = `${baseUrl}/report/${token}`;
      const cleanPhone = (patient.phone || '').replace(/\D/g, '');
      const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
      const labLabel = labProfile.print_lab_name || labProfile.lab_name;
      const msg = `Hello ${patient.title} ${patient.patient_name}, your lab report (${patient.reg_no}) from ${labLabel} is ready. View / Download PDF: ${reportUrl}`;
      const waUrl = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      setStatusBanner({
        type: 'ok',
        text: `WhatsApp opened with clickable report link for ${patient.patient_name}.`,
      });
      return;
    }

    sendWhatsAppPdfFile(patient);
  }

  function sendWhatsAppPdfFile(patient: PatientLabRecord) {
    const pdfName = shareReportPdfOnWhatsApp(
      patient,
      labProfile,
      getPreviousPatientResults(patient)
    );
    if (pdfName) {
      setStatusBanner({
        type: 'ok',
        text: `PDF "${pdfName}" generated & downloading — attach it in WhatsApp (or use Share sheet on mobile).`,
      });
    }
  }

  function handleWhatsAppShare(patient: PatientLabRecord) {
    setWhatsappSharePatient(patient);
  }

  function toggleTestInBilling(item: DiagnosticTestItem) {
    const activePartner = b2bPartners.find((b) => b.id === selectedB2BId);
    const b2bDisc =
      patientType === 'B2B' && planTier === 'pro' && activePartner
        ? Number(activePartner.discount_percent || 0)
        : 0;
    const effectivePrice = Math.max(0, Math.round(item.price * (1 - b2bDisc / 100)));

    const exists = selectedTests.some((t) => t.id === item.id);
    if (exists) {
      setSelectedTests(selectedTests.filter((t) => t.id !== item.id));
    } else {
      setSelectedTests([
        ...selectedTests,
        {
          id: item.id,
          code: item.code,
          name: item.name,
          department: item.department,
          price: effectivePrice,
          sampleType: item.sampleType,
          parameters: item.parameters,
        },
      ]);
    }
  }

  function applyMasterPackageAndReturnToBilling(pkg: MasterHealthPackage) {
    const matched = catalogTests.filter((t) => pkg.testCodes.includes(t.code));
    const perTestPrice =
      matched.length > 0 ? Math.round(pkg.offerPrice / matched.length) : pkg.offerPrice;
    const billedItems: BilledTestItem[] = matched.map((t, idx) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      department: t.department,
      price: idx === 0 ? pkg.offerPrice - perTestPrice * (matched.length - 1) : perTestPrice,
      sampleType: t.sampleType,
      parameters: t.parameters,
    }));
    setSelectedTests(billedItems);
    setSelectedDept('All');
    setShowPackageListView(false);
    setActiveTab('billing');
    setStatusBanner({
      type: 'ok',
      text: `Applied "${pkg.name}" (₹${pkg.offerPrice}) — Ready in Billing!`,
    });
  }

  function updateSelectedTestPrice(testId: string, newPrice: number) {
    setSelectedTests(
      selectedTests.map((t) => (t.id === testId ? { ...t, price: Math.max(0, newPrice) } : t))
    );
  }

  const subtotalAmount = useMemo(
    () => selectedTests.reduce((sum, t) => sum + Number(t.price || 0), 0),
    [selectedTests]
  );
  const netPayableAmount = useMemo(
    () => Math.max(0, subtotalAmount - (Number(discountAmount) || 0)),
    [subtotalAmount, discountAmount]
  );
  const balanceDueAmount = useMemo(
    () => Math.max(0, netPayableAmount - (Number(paidAmount) || 0)),
    [netPayableAmount, paidAmount]
  );

  async function handleSaveBill(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatientIdForBilling) {
      setStatusBanner({
        type: 'err',
        text: 'Select an enrolled patient first (or enroll a patient on the Enrollment tab).',
      });
      return;
    }
    if (selectedTests.length === 0) {
      setStatusBanner({ type: 'err', text: 'Select at least one test or package to bill.' });
      return;
    }

    const paidNum = Number(paidAmount) || 0;
    const discNum = Number(discountAmount) || 0;
    const payStatus: PatientLabRecord['payment_status'] =
      balanceDueAmount <= 0 ? 'Paid' : paidNum > 0 ? 'Partial' : 'Pending / Credit';

    const targetPatient = patients.find((p) => p.id === selectedPatientIdForBilling);
    if (!targetPatient) return;

    const wasAlreadyBilled =
      Array.isArray(targetPatient.tests) && targetPatient.tests.length > 0;

    const prevDueForThisPatient = Number(targetPatient.balance_due || 0);
    const updatedPatient: PatientLabRecord = {
      ...targetPatient,
      sample_collected_at: targetPatient.sample_collected_at || new Date().toISOString(),
      tests: selectedTests,
      subtotal: subtotalAmount,
      discount: discNum,
      net_payable: netPayableAmount,
      paid_amount: paidNum,
      balance_due: balanceDueAmount,
      payment_mode: paymentMode,
      payment_status: payStatus,
      sample_status: 'In Processing',
    };

    const nextList = patients.map((p) => (p.id === updatedPatient.id ? updatedPatient : p));
    savePatientsList(nextList, updatedPatient);

    if (!wasAlreadyBilled) {
      const billMonth = (updatedPatient.visit_date || activeMonthKey).slice(0, 7);
      const prevUsedForMonth = Math.max(
        Number(monthlyBilledCountsMap[billMonth] || 0),
        monthlyPatientsCount
      );
      const nextCountForMonth = prevUsedForMonth + 1;
      const nextCountsMap = {
        ...monthlyBilledCountsMap,
        [billMonth]: nextCountForMonth,
      };
      setMonthlyBilledCountsMap(nextCountsMap);
      safeSetLocalStorage('drn_monthly_billed_counts_v1', JSON.stringify(nextCountsMap));

      const shouldDeductPurchasedCredit =
        planTier === 'starter' && prevUsedForMonth >= baseMonthlyAllowance;

      if (typeof window !== 'undefined') {
        try {
          const activeLab = JSON.parse(localStorage.getItem('drn_active_lab') || 'null');
          if (activeLab) {
            const updatedLab = await consumeBilledEntryCredit(activeLab);
            if (shouldDeductPurchasedCredit && extraPatientCredits > 0) {
              const nextExtra = Math.max(0, extraPatientCredits - 1);
              setExtraPatientCredits(nextExtra);
              safeSetLocalStorage('drn_lab_extra_credits', String(nextExtra));
              safeSetLocalStorage(
                'drn_active_lab',
                JSON.stringify({
                  ...(updatedLab || activeLab),
                  extra_credits: nextExtra,
                  extra_patient_credits: nextExtra,
                })
              );
            } else if (updatedLab && typeof updatedLab.extra_credits === 'number') {
              setExtraPatientCredits(Math.max(0, updatedLab.extra_credits));
            }
          } else if (shouldDeductPurchasedCredit && extraPatientCredits > 0) {
            const nextExtra = Math.max(0, extraPatientCredits - 1);
            setExtraPatientCredits(nextExtra);
            safeSetLocalStorage('drn_lab_extra_credits', String(nextExtra));
          }
        } catch {
          if (shouldDeductPurchasedCredit && extraPatientCredits > 0) {
            const nextExtra = Math.max(0, extraPatientCredits - 1);
            setExtraPatientCredits(nextExtra);
            safeSetLocalStorage('drn_lab_extra_credits', String(nextExtra));
          }
        }
      }
    }

    const effectivePartnerId =
      updatedPatient.b2b_partner_id ||
      (updatedPatient.patient_type === 'B2B' ? selectedB2BId : undefined);
    const effectivePartnerName =
      updatedPatient.b2b_partner_name ||
      b2bPartners.find((b) => b.id === effectivePartnerId)?.partner_name;

    if (
      planTier === 'pro' &&
      updatedPatient.patient_type === 'B2B' &&
      (effectivePartnerId || effectivePartnerName)
    ) {
      const dueDelta = balanceDueAmount - prevDueForThisPatient;
      const updatedPartners = b2bPartners.map((b) => {
        const match =
          (effectivePartnerId && b.id === effectivePartnerId) ||
          (effectivePartnerName &&
            b.partner_name.toLowerCase() === effectivePartnerName.toLowerCase());
        if (!match) return b;
        return {
          ...b,
          balance_due: Math.max(0, Number(b.balance_due || 0) + dueDelta),
        };
      });
      await syncB2BPartnersState(updatedPartners);
    }

    setSelectedTests([]);
    setDiscountAmount('0');
    setPaidAmount('0');
    setSelectedPatientIdForBilling('');
    setActiveTab('today');
    setStatusBanner({
      type: 'ok',
      text: `Bill saved for ${updatedPatient.patient_name} (${updatedPatient.reg_no}) — Net ₹${netPayableAmount}, Due ₹${balanceDueAmount}.`,
    });
  }

  function handleClearPendingCredit(patient: PatientLabRecord) {
    let updatedRec: PatientLabRecord | undefined;
    const updatedList = patients.map((p) => {
      if (p.id === patient.id) {
        updatedRec = {
          ...p,
          paid_amount: Number(p.net_payable || 0),
          balance_due: 0,
          payment_status: 'Paid' as const,
        };
        return updatedRec;
      }
      return p;
    });
    savePatientsList(updatedList, updatedRec);
    setStatusBanner({
      type: 'ok',
      text: `Cleared pending/credit for ${patient.patient_name} (${patient.reg_no}) — Now marked Paid.`,
    });
  }

  function handleCreateCustomPanel(e: React.FormEvent) {
    e.preventDefault();
    if (!newPanelName.trim()) return;
    const lines = newPanelParams
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const parsedParams: TestParameter[] = lines.map((line, i) => {
      const parts = line.split('|').map((s) => s.trim());
      const pName = parts[0] || `Parameter ${i + 1}`;
      const unit = parts[1] || '';
      const refText = parts[2] || 'Normal';
      const minVal = parts[3] !== undefined && parts[3] !== '' ? Number(parts[3]) : undefined;
      const maxVal = parts[4] !== undefined && parts[4] !== '' ? Number(parts[4]) : undefined;
      return {
        id: `custom-${Date.now()}-${i}`,
        name: pName,
        unit,
        maleMin: minVal,
        maleMax: maxVal,
        femaleMin: minVal,
        femaleMax: maxVal,
        referenceText: refText,
      };
    });

    const created: DiagnosticTestItem = {
      id: `CUST-${Date.now()}`,
      code: (newPanelCode.trim() || newPanelName.slice(0, 6)).toUpperCase(),
      name: newPanelName.trim(),
      department: newPanelDept,
      price: Number(newPanelPrice) || 300,
      sampleType: newPanelSample || 'Serum',
      tatHours: 3,
      isPopular: true,
      parameters:
        parsedParams.length > 0
          ? parsedParams
          : [
              {
                id: `cust-p-${Date.now()}`,
                name: newPanelName.trim(),
                unit: '',
                referenceText: 'Normal',
              },
            ],
    };

    const nextCustom = [created, ...customTests];
    setCustomTests(nextCustom);
    safeSetLocalStorage('drn_custom_tests', JSON.stringify(nextCustom));
    setNewPanelName('');
    setNewPanelCode('');
    setShowAddPanelModal(false);
    setStatusBanner({ type: 'ok', text: `Added new panel "${created.name}" to catalog!` });
  }

  function handleCreateBloodPackage(e: React.FormEvent) {
    e.preventDefault();
    if (!newPkgName.trim()) return;

    const codes = newPkgTestCodesInput
      .split(/[,;\n]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const offerVal = Math.max(0, Number(newPkgOfferPrice) || 0);
    const mrpVal = Math.max(offerVal, Number(newPkgMrp) || offerVal);

    const createdPkg: MasterHealthPackage = {
      id: `PKG-${Date.now()}`,
      code: `PKG-${Math.floor(100 + Math.random() * 900)}`,
      name: newPkgName.trim(),
      mrp: mrpVal,
      offerPrice: offerVal,
      description:
        newPkgDesc.trim() ||
        (codes.length > 0 ? codes.join(', ') : 'Custom Blood Check Package'),
      testCodes: codes,
    };

    const nextPkgs = [createdPkg, ...customPackages];
    setCustomPackages(nextPkgs);
    safeSetLocalStorage('drn_custom_blood_packages', JSON.stringify(nextPkgs));
    setNewPkgName('');
    setNewPkgDesc('');
    setShowAddPanelModal(false);
    setStatusBanner({
      type: 'ok',
      text: `Created Blood Check Package "${createdPkg.name}" (₹${createdPkg.offerPrice})!`,
    });
  }

  function handleAddParameterToEditor() {
    const newParam: TestParameter = {
      id: `param-${Date.now()}-${editPanelParamsDraft.length + 1}`,
      name: `Parameter ${editPanelParamsDraft.length + 1}`,
      unit: '',
      referenceText: 'Normal',
    };
    setEditPanelParamsDraft((prev) => [...prev, newParam]);
    setConfirmDeleteParamIdx(null);
  }

  function handleRemoveParameterFromEditor(idx: number) {
    setEditPanelParamsDraft((prev) => prev.filter((_, i) => i !== idx));
    setConfirmDeleteParamIdx(null);
  }

  function handleDeleteSelectedPanel() {
    if (!editPriceTestId) return;
    const target = catalogTests.find((t) => t.id === editPriceTestId);
    const targetName = target?.name || editPriceTestId;

    const nextCustom = customTests.filter((t) => t.id !== editPriceTestId);
    setCustomTests(nextCustom);
    safeSetLocalStorage('drn_custom_tests', JSON.stringify(nextCustom));

    const isBuiltIn = ALL_DIAGNOSTIC_TESTS.some((t) => t.id === editPriceTestId);
    if (isBuiltIn && !deletedTestIds.includes(editPriceTestId)) {
      const nextDeleted = [...deletedTestIds, editPriceTestId];
      setDeletedTestIds(nextDeleted);
      safeSetLocalStorage('drn_deleted_test_ids_v1', JSON.stringify(nextDeleted));
    }

    const nextOverrides = { ...priceOverrides };
    delete nextOverrides[editPriceTestId];
    setPriceOverrides(nextOverrides);
    safeSetLocalStorage('drn_price_overrides', JSON.stringify(nextOverrides));

    const nextTestOverrides = { ...testOverrides };
    delete nextTestOverrides[editPriceTestId];
    setTestOverrides(nextTestOverrides);
    safeSetLocalStorage('drn_test_overrides_v1', JSON.stringify(nextTestOverrides));

    setSelectedTests((prev) => prev.filter((t) => t.id !== editPriceTestId));
    setEditPriceTestId('');
    setEditPriceValue('');
    setEditPanelNameInput('');
    setEditPanelParamsDraft([]);
    setConfirmDeleteParamIdx(null);
    setConfirmDeletePanel(false);
    setStatusBanner({ type: 'ok', text: `Deleted panel "${targetName}" from catalog.` });
  }

  function handleSaveCatalogPriceOverride() {
    if (!editPriceTestId) return;
    const val = Number(editPriceValue);
    if (Number.isNaN(val) || val < 0) return;

    const cleanName = editPanelNameInput.trim();
    const nextOverrides = { ...priceOverrides, [editPriceTestId]: val };
    setPriceOverrides(nextOverrides);
    safeSetLocalStorage('drn_price_overrides', JSON.stringify(nextOverrides));

    const nextTestOverrides = {
      ...testOverrides,
      [editPriceTestId]: {
        name: cleanName || undefined,
        price: val,
        parameters: editPanelParamsDraft,
      },
    };
    setTestOverrides(nextTestOverrides);
    safeSetLocalStorage('drn_test_overrides_v1', JSON.stringify(nextTestOverrides));

    setConfirmDeleteParamIdx(null);
    setConfirmDeletePanel(false);
    setStatusBanner({
      type: 'ok',
      text: `Updated panel name, price (₹${val}), parameters & reference ranges.`,
    });
  }

  function openResultEntryModal(patient: PatientLabRecord) {
    setActiveResultPatient(patient);
    setDraftResults({ ...(patient.results || {}) });
    setSampleStatusDraft(patient.sample_status || 'Report Ready');
    setMachinePortText('');
  }

  function applyAnalyzerReadingsMap(readings: Record<string, string>) {
    if (!activeResultPatient) return;
    const nextDraft = { ...draftResults };
    let matchedCount = 0;

    activeResultPatient.tests.forEach((test) => {
      test.parameters.forEach((param) => {
        const paramKeyLower = param.name.toLowerCase();
        const codeLower = test.code.toLowerCase();
        Object.entries(readings).forEach(([rawKey, rawVal]) => {
          if (!rawKey || !rawVal) return;
          const kLower = rawKey.toLowerCase();
          if (paramKeyLower.includes(kLower) || kLower.includes(codeLower)) {
            nextDraft[param.id] = rawVal;
            matchedCount++;
          }
        });
      });
    });

    setDraftResults(nextDraft);
    setStatusBanner({
      type: 'ok',
      text:
        matchedCount > 0
          ? `Pulled ${matchedCount} analyzer values into result fields!`
          : 'Parsed machine readings—open a patient result modal and verify values.',
    });
  }

  function handlePullFromMachine() {
    if (!activeResultPatient || !machinePortText.trim()) return;
    const parsedMap: Record<string, string> = {};
    const tokens = machinePortText
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    tokens.forEach((tok) => {
      const [rawKey, rawVal] = tok.split(/[:=]+/).map((s) => s.trim());
      if (rawKey && rawVal) {
        parsedMap[rawKey] = rawVal;
      }
    });

    applyAnalyzerReadingsMap(parsedMap);
  }

  function handleSaveResults() {
    if (!activeResultPatient) return;
    const hasAnyVal = Object.values(draftResults).some((v) => String(v || '').trim() !== '');
    const nowIso = new Date().toISOString();
    let updatedRec: PatientLabRecord | undefined;
    const updatedList = patients.map((p) => {
      if (p.id === activeResultPatient.id) {
        updatedRec = {
          ...p,
          results: draftResults,
          results_entered: hasAnyVal || p.results_entered,
          report_generated_at: hasAnyVal ? nowIso : p.report_generated_at,
          sample_status: hasAnyVal ? 'Report Ready' : sampleStatusDraft,
        };
        return updatedRec;
      }
      return p;
    });
    savePatientsList(updatedList, updatedRec);
    setActiveResultPatient(null);
    setStatusBanner({
      type: 'ok',
      text: `Saved test results for ${activeResultPatient.patient_name}.`,
    });
  }

  async function handleConfirmCancelBill(e: React.FormEvent) {
    e.preventDefault();
    if (!cancellingPatient || !cancelReasonInput.trim()) {
      setStatusBanner({ type: 'err', text: 'Please enter a reason for cancellation/refund.' });
      return;
    }

    let cancelledRec: PatientLabRecord | undefined;
    const updatedList = patients.map((p) => {
      if (p.id === cancellingPatient.id) {
        cancelledRec = {
          ...p,
          is_cancelled: true,
          cancel_reason: cancelReasonInput.trim(),
        };
        return cancelledRec;
      }
      return p;
    });
    savePatientsList(updatedList, cancelledRec);

    try {
      const supabase = getSupabase();
      await supabase.from('audit_logs').insert([
        {
          lab_id: labId,
          action_type: 'BILL_CANCELLED_REFUND',
          patient_reg_no: cancellingPatient.reg_no,
          patient_name: cancellingPatient.patient_name,
          amount: cancellingPatient.net_payable,
          reason: cancelReasonInput.trim(),
        },
      ]);
    } catch {
      // Ignore if offline
    }

    setCancellingPatient(null);
    setCancelReasonInput('');
    setStatusBanner({
      type: 'ok',
      text: `Patient/Bill ${cancellingPatient.reg_no} deleted & logged in audit trail.`,
    });
  }

  function handleImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    fieldKey: keyof LabBrandingConfig,
    cleanBackground = false
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const isSigField = String(fieldKey).includes('signature');
        const maxDim = isSigField ? 260 : 220;
        const finalUrl = cleanBackground
          ? await removeLightBackgroundDataUrl(reader.result, 228, maxDim)
          : reader.result;
        setLabProfile((prev) => ({ ...prev, [fieldKey]: finalUrl }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveLabBrandingSettings(e: React.FormEvent) {
    e.preventDefault();
    try {
      const cleanedTechSig = labProfile.tech_signature_url
        ? await removeLightBackgroundDataUrl(labProfile.tech_signature_url, 228, 260)
        : '';
      const cleanedPathSig = labProfile.pathologist_signature_url
        ? await removeLightBackgroundDataUrl(labProfile.pathologist_signature_url, 228, 260)
        : '';
      const cleanedMicroSig = labProfile.microbiologist_signature_url
        ? await removeLightBackgroundDataUrl(labProfile.microbiologist_signature_url, 228, 260)
        : '';
      const cleanedBioSig = labProfile.biochemist_signature_url
        ? await removeLightBackgroundDataUrl(labProfile.biochemist_signature_url, 228, 260)
        : '';

      const nextProfile: LabBrandingConfig = {
        ...labProfile,
        lab_name_font: labProfile.lab_name_font || 'Arial, Helvetica, sans-serif',
        lab_name_color: labProfile.lab_name_color || '#1e3a8a',
        logo_url: labProfile.logo_url || '',
        iso_logo_url: labProfile.iso_logo_url || '',
        tech_signature_url: cleanedTechSig,
        pathologist_signature_url: cleanedPathSig,
        microbiologist_signature_url: cleanedMicroSig,
        biochemist_signature_url: cleanedBioSig,
      };
      setLabProfile(nextProfile);

      safeSetLocalStorage('drn_lab_branding_v1', JSON.stringify(nextProfile));

      if (labId && !String(labId).startsWith('LAB-')) {
        const supabase = getSupabase();
        const updatePayload: Record<string, any> = {
          lab_name: nextProfile.lab_name,
          print_lab_name: nextProfile.print_lab_name || nextProfile.lab_name,
          lab_name_font: nextProfile.lab_name_font,
          lab_name_color: nextProfile.lab_name_color,
          address: nextProfile.address,
          phone: nextProfile.phone,
          email: nextProfile.email,
          logo_url: nextProfile.logo_url,
          tech_name: nextProfile.tech_name,
          tech_signature_url: nextProfile.tech_signature_url,
          pathologist_name: nextProfile.pathologist_name,
          pathologist_signature_url: nextProfile.pathologist_signature_url,
          microbiologist_name: nextProfile.microbiologist_name,
          microbiologist_signature_url: nextProfile.microbiologist_signature_url,
          biochemist_name: nextProfile.biochemist_name,
          biochemist_signature_url: nextProfile.biochemist_signature_url,
        };
        await supabase.from('labs').update(updatePayload).eq('id', labId);
        await supabase.from('lab_profiles').update(updatePayload).eq('id', labId);
      }
      setStatusBanner({
        type: 'ok',
        text: 'Saved Lab Name, Font Style, Color, Crisp Logo, Timings & Signatures!',
      });
    } catch (err: any) {
      setStatusBanner({ type: 'err', text: err.message || 'Saved locally' });
    }
  }

  function getRechargePrice(
    tier: 'starter' | 'pro' | 'credits',
    days: 30 | 90 | 180 | 365
  ): number {
    if (tier === 'credits') {
      return platformConfig.credit_pack_price;
    }
    if (tier === 'pro') {
      if (days === 30) return platformConfig.pro_monthly_price;
      if (days === 90) return platformConfig.pro_quarterly_price;
      if (days === 180) return platformConfig.pro_halfyearly_price;
      return platformConfig.pro_yearly_price;
    }
    if (days === 30) return platformConfig.plan_monthly_price;
    if (days === 90) return platformConfig.plan_quarterly_price;
    if (days === 180) return platformConfig.plan_halfyearly_price;
    return platformConfig.plan_yearly_price;
  }

  async function handleSubmitUtrRecharge(e: React.FormEvent) {
    e.preventDefault();
    if (!utrInput.trim()) return;
    setSubmittingUtr(true);
    const amountVal = getRechargePrice(rechargeTier, selectedPackDays);
    const planLabel =
      rechargeTier === 'credits'
        ? `+${platformConfig.credit_pack_entries} Extra Credits Pack`
        : rechargeTier === 'pro'
        ? `Pro Lab — ${selectedPackDays} Days Pack`
        : `Simple Lab — ${selectedPackDays} Days Pack`;

    const adminUtrEntry = {
      id: `UTR-${Date.now()}`,
      lab_id: labId || 'LAB-UNKNOWN',
      lab_name: labProfile.lab_name,
      category: rechargeTier === 'starter' ? 'simple' : rechargeTier,
      plan_label: planLabel,
      duration_days: rechargeTier === 'credits' ? 0 : selectedPackDays,
      amount: amountVal,
      utr_number: utrInput.trim(),
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    try {
      const existingAdminQueue =
        typeof window !== 'undefined'
          ? JSON.parse(localStorage.getItem('drn_utr_requests') || '[]')
          : [];
      safeSetLocalStorage(
        'drn_utr_requests',
        JSON.stringify([adminUtrEntry, ...existingAdminQueue])
      );

      const supabase = getSupabase();
      await supabase.from('payment_requests').insert([adminUtrEntry]);
      setUtrInput('');
      setShowRechargeModal(false);
      setStatusBanner({
        type: 'ok',
        text: `UTR "${adminUtrEntry.utr_number}" submitted for ${planLabel}! Once Master Admin presses Agree / Approve, your software unlocks automatically.`,
      });
    } catch {
      setUtrInput('');
      setShowRechargeModal(false);
      setStatusBanner({
        type: 'ok',
        text: `UTR "${adminUtrEntry.utr_number}" saved & queued for Master Admin verification.`,
      });
    } finally {
      setSubmittingUtr(false);
    }
  }

  async function handleLogout() {
    const supabase = getSupabase();
    await supabase.auth.signOut();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('drn_active_lab');
      sessionStorage.removeItem('drn_lab_session_active');
      document.cookie = 'drn_role=; path=/; max-age=0';
    }
    router.push('/');
  }

  const filteredCatalogTests = useMemo(() => {
    const q = testSearch.trim().toLowerCase();
    return catalogTests.filter((t) => {
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (selectedDept === 'All') return true;
      if (selectedDept === 'Popular')
        return favoriteTestIds.includes(t.id) || Boolean(t.isPopular);
      if (selectedDept === 'Packages') return false;
      return t.department === selectedDept;
    });
  }, [catalogTests, testSearch, selectedDept, favoriteTestIds]);

  const calcFilteredTests = useMemo(() => {
    const q = calcSearch.trim().toLowerCase();
    if (!q) return catalogTests.slice(0, 30);
    return catalogTests.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q)
    );
  }, [catalogTests, calcSearch]);

  const calcSubtotal = useMemo(
    () => calcSelectedTests.reduce((s, t) => s + Number(t.price || 0), 0),
    [calcSelectedTests]
  );
  const calcNetTotal = useMemo(
    () => Math.max(0, calcSubtotal - (Number(calcDiscount) || 0)),
    [calcSubtotal, calcDiscount]
  );

  const archivedPatients = useMemo(() => {
    return patients
      .filter((p) => !p.is_cancelled)
      .filter((p) => {
        if (historyDateFilter && p.visit_date !== historyDateFilter) return false;
        if (historySearch.trim()) {
          const q = historySearch.toLowerCase();
          return (
            p.patient_name.toLowerCase().includes(q) ||
            p.reg_no.toLowerCase().includes(q) ||
            (p.phone || '').includes(q)
          );
        }
        return true;
      });
  }, [patients, historyDateFilter, historySearch]);

  const groupedHistoryByDate = useMemo(() => {
    const map = new Map<string, PatientLabRecord[]>();
    for (const p of archivedPatients) {
      const d = p.visit_date || 'Unknown Date';
      const list = map.get(d) || [];
      list.push(p);
      map.set(d, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [archivedPatients]);

  const referralRows = useMemo(() => {
    const map: Record<
      string,
      {
        monthKey: string;
        doctorName: string;
        patientCount: number;
        totalBillAmount: number;
      }
    > = {};

    patients
      .filter((p) => !p.is_cancelled)
      .forEach((p) => {
        const monthKey = (p.visit_date || todayStr).slice(0, 7);
        const doc = (p.referring_doctor || '').trim() || 'Self';
        const key = `${monthKey}__${doc}`;

        if (!map[key]) {
          map[key] = {
            monthKey,
            doctorName: doc,
            patientCount: 0,
            totalBillAmount: 0,
          };
        }
        map[key].patientCount += 1;
        map[key].totalBillAmount += Number(p.net_payable || 0);
      });

    return Object.values(map).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [patients, todayStr]);

  const monthlyIncomeSummary = useMemo(() => {
    const monthMap: Record<
      string,
      {
        month: string;
        patientsCount: number;
        billedTotal: number;
        collectedTotal: number;
        dueTotal: number;
      }
    > = {};

    patients
      .filter((p) => !p.is_cancelled)
      .forEach((p) => {
        const m = (p.visit_date || todayStr).slice(0, 7);
        if (!monthMap[m]) {
          monthMap[m] = {
            month: m,
            patientsCount: 0,
            billedTotal: 0,
            collectedTotal: 0,
            dueTotal: 0,
          };
        }
        monthMap[m].patientsCount += 1;
        monthMap[m].billedTotal += Number(p.net_payable || 0);
        monthMap[m].collectedTotal += Number(p.paid_amount || 0);
        monthMap[m].dueTotal += Number(p.balance_due || 0);
      });

    return Object.values(monthMap)
      .sort((a, b) => b.month.localeCompare(a.month))
      .slice(0, 12);
  }, [patients, todayStr]);

  function getPreviousPatientResults(
    current: PatientLabRecord
  ): Record<string, string> | undefined {
    const older = patients.find(
      (p) =>
        p.id !== current.id &&
        !p.is_cancelled &&
        p.results_entered &&
        (p.patient_name.toLowerCase() === current.patient_name.toLowerCase() ||
          (current.phone && p.phone === current.phone))
    );
    return older?.results;
  }

  const navItems: Array<{
    id: string;
    label: string;
    action: () => void;
    isSelected: boolean;
  }> = [
    {
      id: 'enrollment',
      label: 'Patient Enrollment',
      action: () => setActiveTab('enrollment'),
      isSelected: activeTab === 'enrollment',
    },
    {
      id: 'today',
      label: `Today's Summary (${todaysPatients.length})`,
      action: () => setActiveTab('today'),
      isSelected: activeTab === 'today',
    },
    {
      id: 'history',
      label: 'Patient Summary Details',
      action: () => setActiveTab('history'),
      isSelected: activeTab === 'history',
    },
    {
      id: 'referral_income',
      label: 'Referral & Income',
      action: () => setActiveTab('referral_income'),
      isSelected: activeTab === 'referral_income',
    },
    {
      id: 'settings',
      label: 'Branding & Signatures',
      action: () => setActiveTab('settings'),
      isSelected: activeTab === 'settings',
    },
    {
      id: 'add_panel',
      label: 'Add Panel / Edit Price',
      action: () => setShowAddPanelModal(true),
      isSelected: showAddPanelModal,
    },
  ];

  const rechargeAmountForSelected = getRechargePrice(rechargeTier, selectedPackDays);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
        Verifying laboratory login session...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-3 md:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        <LabSaasControls
          onAnalyzerReadings={applyAnalyzerReadingsMap}
          planTier={planTier}
        />

        {showDismissibleExpiryReminder && (
          <div className="bg-amber-500 text-slate-950 rounded-2xl px-4 py-3 shadow-2xl border-2 border-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-black">
              ⏰ Subscription Closing Soon: Only {remainingDays} day
              {remainingDays === 1 ? '' : 's'} left to recharge (Valid till{' '}
              {subscriptionEndsAt}). Recharge now to avoid service interruption!
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openUpgradeModal(planTier === 'pro' ? 'pro' : 'starter')}
                className="rounded-xl bg-slate-950 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-slate-800"
              >
                Recharge Now
              </button>
              <button
                type="button"
                title="Close Reminder"
                onClick={() => setDismissedExpiryWarningForDate(todayStr)}
                className="rounded-lg bg-slate-950/20 hover:bg-slate-950/35 px-2.5 py-1 text-sm font-black text-slate-950"
              >
                ❌
              </button>
            </div>
          </div>
        )}

        <header className="bg-slate-900/95 border border-blue-900/60 rounded-2xl p-4 md:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xl">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl md:text-2xl font-extrabold text-white tracking-tight">
                {labProfile.print_lab_name || labProfile.lab_name}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-950 border border-blue-600 text-blue-200">
                DRN DIGITAL LAB LIMS
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                  liveSyncStatus === 'live'
                    ? 'bg-emerald-950 border-emerald-500/70 text-emerald-300'
                    : liveSyncStatus === 'reconnecting'
                    ? 'bg-amber-950 border-amber-500/70 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {liveSyncStatus === 'live'
                  ? '● Live Sync'
                  : liveSyncStatus === 'reconnecting'
                  ? '↻ Reconnecting Sync'
                  : '◌ Connecting Sync'}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                  planTier === 'pro'
                    ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                    : 'bg-amber-950 border-amber-500/70 text-amber-200'
                }`}
              >
                {planTier === 'pro'
                  ? 'PRO LAB (UNLIMITED + B2B)'
                  : `SIMPLE LAB (${monthlyPatientsCount}/${baseMonthlyAllowance} THIS MONTH • ${remainingBaseThisMonth} + ${remainingExtraCredits} = ${totalRemainingCredits} REMAINING)`}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {labProfile.address || 'Diagnostic & Pathology Management System'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {planTier === 'pro' && !isSubscriptionExpired ? (
              <Link
                href="/b2b"
                style={TOP_UTILITY_BLUE_STYLE}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-transform hover:scale-[1.02] whitespace-nowrap"
              >
                + B2B Registration &amp; Ledger
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openUpgradeModal('pro')}
                style={ORANGE_PACKAGE_PILL_STYLE}
                className="px-3.5 py-2 rounded-xl text-xs font-extrabold text-white transition-transform hover:scale-[1.02] whitespace-nowrap"
              >
                🔒 B2B (Upgrade to Pro)
              </button>
            )}

            <button
              type="button"
              onClick={() => openUpgradeModal(planTier === 'pro' ? 'pro' : 'starter')}
              style={isSubscriptionExpired ? RED_BLACK_RADIANT_BTN_STYLE : TOP_UTILITY_BLUE_STYLE}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-transform hover:scale-[1.02] whitespace-nowrap"
            >
              {isSubscriptionExpired
                ? '0d Left — Compulsory Subscribe'
                : `Subscription (${remainingDays}d left)`}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="btn-radiant-danger px-3.5 py-2 rounded-xl text-xs font-bold text-white whitespace-nowrap"
            >
              Logout
            </button>
          </div>
        </header>

        {isSubscriptionExpired ? (
          <div className="bg-slate-900 border-2 border-red-500/80 rounded-2xl p-6 md:p-10 text-center space-y-5 shadow-2xl">
            <div className="inline-block px-4 py-1.5 rounded-full bg-red-950 border border-red-500 text-red-200 text-xs font-black uppercase tracking-wider">
              ⛔ Subscription Expired (0 Days Left) — Compulsory Recharge Required
            </div>
            <h2 className="text-2xl md:text-3xl font-black text-white">
              Subscribe to Simple Lab or Pro Lab to Continue
            </h2>
            <p className="text-sm text-slate-300 max-w-2xl mx-auto">
              Your subscription period has ended{subscriptionEndsAt ? ` (${subscriptionEndsAt})` : ''}.
              Patient enrollment is locked until you recharge a Simple or Pro Lab plan and enter your UTR number for Master Admin approval.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => openUpgradeModal('starter')}
                style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                className="px-6 py-3 rounded-xl text-sm font-extrabold text-white transition-transform hover:scale-[1.03]"
              >
                Subscribe Simple Lab Plan
              </button>
              <button
                type="button"
                onClick={() => openUpgradeModal('pro')}
                style={ORANGE_PACKAGE_PILL_STYLE}
                className="px-6 py-3 rounded-xl text-sm font-extrabold text-white transition-transform hover:scale-[1.03]"
              >
                Subscribe Pro Lab Plan (Unlimited + B2B)
              </button>
            </div>
          </div>
        ) : (
          <>
            <nav className="flex items-center justify-start lg:justify-between gap-2 overflow-x-auto bg-slate-900/80 border border-slate-800 rounded-2xl p-2">
              {navItems.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={tab.action}
                  style={
                    tab.isSelected ? GREEN_BLACK_RADIANT_ACTIVE_STYLE : GREEN_BLACK_RADIANT_STYLE
                  }
                  className="px-3.5 py-2 rounded-xl text-xs font-extrabold text-white whitespace-nowrap shrink-0 transition-transform hover:scale-[1.02]"
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            {statusBanner && (
              <div
                className={`p-3.5 rounded-xl border text-sm font-semibold flex items-center justify-between ${
                  statusBanner.type === 'ok'
                    ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200'
                    : 'bg-red-950/80 border-red-500/50 text-red-200'
                }`}
              >
                <span>{statusBanner.text}</span>
                <button
                  type="button"
                  onClick={() => setStatusBanner(null)}
                  className="text-xs underline ml-4"
                >
                  Dismiss
                </button>
              </div>
            )}

            {loading ? (
              <div className="bg-slate-900 rounded-2xl p-8 text-center text-slate-400">
                Loading DRN Digital Lab workspace...
              </div>
            ) : (
              <>
                {activeTab === 'enrollment' && (
                  <form
                    onSubmit={handleEnrollAndProceedToBilling}
                    className="bg-slate-900/90 border border-blue-900/50 rounded-2xl p-6 space-y-5 shadow-xl"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                      <div>
                        <h2 className="text-lg font-bold text-white">Patient Enrollment</h2>
                        <p className="text-xs text-slate-400">
                          {planTier === 'pro'
                            ? 'Pro Lab Active: Unlimited monthly/daily patients & B2B partner samples enabled.'
                            : `Simple Lab Plan: ${monthlyPatientsCount}/${baseMonthlyAllowance} monthly entries used • Remaining: ${remainingBaseThisMonth} current month + ${remainingExtraCredits} extra credits = ${totalRemainingCredits} remaining.`}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPatientType('Walk-In')}
                          style={
                            patientType === 'Walk-In'
                              ? GREEN_BLACK_RADIANT_ACTIVE_STYLE
                              : GREEN_BLACK_RADIANT_STYLE
                          }
                          className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold text-white transition-transform hover:scale-[1.03]"
                        >
                          Walk-In Patient
                        </button>
                        <button
                          type="button"
                          onClick={handleSelectB2BMode}
                          style={
                            planTier === 'pro' && patientType === 'B2B'
                              ? GREEN_BLACK_RADIANT_ACTIVE_STYLE
                              : planTier === 'pro'
                              ? GREEN_BLACK_RADIANT_STYLE
                              : ORANGE_PACKAGE_PILL_STYLE
                          }
                          className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold text-white transition-transform hover:scale-[1.03]"
                        >
                          {planTier === 'pro' ? 'B2B Partner Sample' : '🔒 B2B (Pro Only)'}
                        </button>
                      </div>
                    </div>

                    {isMonthlyQuotaReached && (
                      <div className="bg-amber-950/70 border border-amber-500/70 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs font-bold text-amber-200">
                          Monthly entry limit reached ({monthlyPatientsCount}/{totalMonthlyAllowance}). Buy {platformConfig.credit_pack_entries} extra non-expiring credits for ₹{platformConfig.credit_pack_price} or upgrade to Pro Lab.
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openUpgradeModal('credits')}
                            style={ORANGE_PACKAGE_PILL_STYLE}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap"
                          >
                            Buy {platformConfig.credit_pack_entries} Credits (₹{platformConfig.credit_pack_price})
                          </button>
                          <button
                            type="button"
                            onClick={() => openUpgradeModal('pro')}
                            style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap"
                          >
                            Upgrade to Pro
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Visit Date
                        </label>
                        <input
                          type="date"
                          value={visitDate}
                          onChange={(e) => setVisitDate(e.target.value)}
                          className={INPUT_FIELD_CLASS}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Title (Auto-Selected)
                        </label>
                        <select
                          value={title}
                          onChange={(e) => {
                            setTitle(e.target.value);
                            setTitleManuallyEdited(true);
                          }}
                          className={INPUT_FIELD_CLASS}
                        >
                          <option>Mr.</option>
                          <option>Mrs.</option>
                          <option>Ms.</option>
                          <option>Master</option>
                          <option>Baby</option>
                          <option>Dr.</option>
                          <option>Mx.</option>
                        </select>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Patient Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                          placeholder="Enter patient name (auto-checks returning patients)"
                          className={INPUT_FIELD_CLASS}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-semibold text-blue-300 mb-1">
                            Age *
                          </label>
                          <input
                            type="number"
                            required
                            min={0}
                            value={age}
                            onChange={(e) => setAge(e.target.value)}
                            placeholder="e.g. 35"
                            className={INPUT_FIELD_CLASS}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-blue-300 mb-1">
                            Unit
                          </label>
                          <select
                            value={ageUnit}
                            onChange={(e) => setAgeUnit(e.target.value)}
                            className="w-full rounded-lg bg-slate-950 border border-slate-600/90 px-2 py-2 text-sm text-white focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/50"
                          >
                            <option>Years</option>
                            <option>Months</option>
                            <option>Days</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Gender *
                        </label>
                        <select
                          required
                          value={gender}
                          onChange={(e) => setGender(e.target.value)}
                          className={INPUT_FIELD_CLASS}
                        >
                          <option value="">-- Select Gender --</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Transgender">Transgender</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Mobile / WhatsApp
                        </label>
                        <input
                          type="text"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="10-digit mobile"
                          className={INPUT_FIELD_CLASS}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Place / Address
                        </label>
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Village / Town"
                          className={INPUT_FIELD_CLASS}
                        />
                      </div>

                      <div className="md:col-span-2 relative">
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Referring Doctor (Click to Pick from Chart or Type New)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={referringDoctor}
                            onFocus={() => setShowDoctorChart(true)}
                            onChange={(e) => {
                              setReferringDoctor(e.target.value);
                              setShowDoctorChart(true);
                            }}
                            placeholder="Self or Dr. Name"
                            className={INPUT_FIELD_CLASS}
                          />
                          <button
                            type="button"
                            onClick={() => setShowDoctorChart((prev) => !prev)}
                            style={TOP_UTILITY_BLUE_STYLE}
                            className="px-3 py-2 rounded-lg text-xs font-bold text-white whitespace-nowrap shrink-0"
                          >
                            Doctors Chart ({doctorChartOptions.length}) ▾
                          </button>
                        </div>

                        {showDoctorChart && (
                          <div className="mt-2 rounded-xl border border-blue-600/60 bg-slate-950 p-3 shadow-2xl space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase text-blue-300">
                                Select Referring Doctor (Self &amp; Saved Doctors)
                              </span>
                              <button
                                type="button"
                                onClick={() => setShowDoctorChart(false)}
                                className="text-[11px] text-slate-400 hover:text-white"
                              >
                                Close ✕
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                              {doctorChartOptions.map((doc) => {
                                const isActiveDoc =
                                  referringDoctor.trim().toLowerCase() === doc.toLowerCase();
                                return (
                                  <button
                                    key={doc}
                                    type="button"
                                    onClick={() => {
                                      setReferringDoctor(doc);
                                      setShowDoctorChart(false);
                                    }}
                                    style={
                                      isActiveDoc
                                        ? GREEN_BLACK_RADIANT_ACTIVE_STYLE
                                        : GREEN_BLACK_RADIANT_STYLE
                                    }
                                    className="px-3 py-1 rounded-lg text-xs font-bold text-white transition-transform hover:scale-[1.03]"
                                  >
                                    {doc}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {patientType === 'B2B' && planTier === 'pro' && (
                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold text-amber-300 mb-1">
                            Select Registered B2B Partner Lab / Clinic *
                          </label>
                          <div className="flex gap-2">
                            <select
                              value={selectedB2BId}
                              onChange={(e) => setSelectedB2BId(e.target.value)}
                              className="w-full rounded-lg bg-slate-950 border border-amber-500/60 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-400"
                            >
                              <option value="">-- Choose B2B Partner --</option>
                              {b2bPartners.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.partner_name} ({b.discount_percent}% B2B rate)
                                </option>
                              ))}
                            </select>
                            <Link
                              href="/b2b"
                              style={TOP_UTILITY_BLUE_STYLE}
                              className="px-3 py-2 rounded-lg text-xs font-bold text-white whitespace-nowrap"
                            >
                              + New B2B
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>

                    {matchingReturningPatients.length > 0 && (
                      <div className="bg-blue-950/50 border border-blue-700/60 rounded-xl p-3 space-y-2">
                        <div className="text-xs font-bold text-blue-200">
                          Returning Patient Match Found (Click to Autofill):
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {matchingReturningPatients.map((mp) => (
                            <button
                              key={mp.id}
                              type="button"
                              onClick={() => applyReturningPatient(mp)}
                              style={GREEN_BLACK_RADIANT_STYLE}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold text-white"
                            >
                              {mp.title} {mp.patient_name} ({mp.phone || mp.reg_no}) — {mp.visit_date}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => setShowBillCalcModal(true)}
                        style={SKY_RED_GRADIENT_BTN_STYLE}
                        className="px-5 py-2.5 rounded-xl font-extrabold text-sm text-white transition-transform hover:scale-[1.02]"
                      >
                        Bill Calculate
                      </button>

                      <button
                        type="button"
                        onClick={handleResetEnrollmentForm}
                        style={RED_WHITE_GRADIENT_BTN_STYLE}
                        className="px-5 py-2.5 rounded-xl font-extrabold text-sm text-slate-950 transition-transform hover:scale-[1.02]"
                      >
                        Reset
                      </button>

                      <button
                        type="submit"
                        disabled={isMonthlyQuotaReached}
                        style={
                          isMonthlyQuotaReached
                            ? ORANGE_PACKAGE_PILL_STYLE
                            : GREEN_BLACK_RADIANT_ACTIVE_STYLE
                        }
                        className="px-6 py-2.5 rounded-xl font-extrabold text-sm text-white transition-transform hover:scale-[1.02] disabled:opacity-75"
                      >
                        {isMonthlyQuotaReached
                          ? `Monthly Limit Reached (${totalMonthlyAllowance}/mo)`
                          : 'Enroll & Proceed to Billing'}
                      </button>
                    </div>
                  </form>
                )}

                {activeTab === 'billing' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-slate-900/90 border border-blue-900/50 rounded-2xl p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                        <input
                          type="text"
                          value={testSearch}
                          onChange={(e) => setTestSearch(e.target.value)}
                          placeholder="Search 550+ tests (e.g. CBC, Hb, FBS, LFT, KFT, TSH, Widal, Dengue)..."
                          className={INPUT_FIELD_CLASS}
                        />
                        {showPackageListView && (
                          <button
                            type="button"
                            onClick={() => setShowPackageListView(false)}
                            style={GREEN_BLACK_RADIANT_STYLE}
                            className="px-4 py-2 rounded-xl text-xs font-extrabold text-white whitespace-nowrap shrink-0"
                          >
                            ← Back to Tests
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {DEPARTMENTS.filter((d) => d !== 'Packages').map((dept) => (
                          <button
                            key={dept}
                            type="button"
                            onClick={() => {
                              setShowPackageListView(false);
                              setSelectedDept(dept);
                            }}
                            style={
                              !showPackageListView && selectedDept === dept
                                ? GREEN_BLACK_RADIANT_ACTIVE_STYLE
                                : GREEN_BLACK_RADIANT_STYLE
                            }
                            className="px-3 py-1 rounded-lg text-xs font-bold text-white"
                          >
                            {dept}
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => setShowPackageListView((prev) => !prev)}
                          style={ORANGE_PACKAGE_PILL_STYLE}
                          className="px-4 py-1.5 rounded-xl text-sm font-extrabold text-white transition-transform hover:scale-[1.03]"
                        >
                          Packages ({allPackages.length})
                        </button>
                      </div>

                      {showPackageListView ? (
                        <div
                          style={ORANGE_BLACK_RADIANT_STYLE}
                          className="rounded-2xl p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-extrabold text-white uppercase tracking-wide">
                              Blood Check Packages — Click Any Package to Load Into Bill
                            </h3>
                          </div>
                          <div className="max-h-[430px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 pr-1">
                            {allPackages.map((pkg) => (
                              <button
                                key={pkg.id}
                                type="button"
                                onClick={() => applyMasterPackageAndReturnToBilling(pkg)}
                                style={{
                                  background:
                                    'linear-gradient(135deg, #09090b 0%, #431407 55%, #c2410c 100%)',
                                  border: '1px solid rgba(253, 186, 116, 0.65)',
                                }}
                                className="p-3.5 rounded-xl text-left flex flex-col justify-between gap-2 transition-transform hover:scale-[1.02]"
                              >
                                <div>
                                  <div className="text-sm font-extrabold text-white">{pkg.name}</div>
                                  <div className="text-xs text-orange-100/85 mt-1">
                                    {pkg.description}
                                  </div>
                                </div>
                                <div className="pt-2 border-t border-white/15 flex items-center justify-between">
                                  <span className="line-through text-xs text-orange-200/70">
                                    ₹{pkg.mrp}
                                  </span>
                                  <span className="text-base font-extrabold text-amber-300">
                                    ₹{pkg.offerPrice}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="max-h-[430px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
                          {filteredCatalogTests.map((t) => {
                            const isSelected = selectedTests.some((st) => st.id === t.id);
                            const isFav = favoriteTestIds.includes(t.id);
                            return (
                              <div
                                key={t.id}
                                className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                                  isSelected
                                    ? 'bg-emerald-950/70 border-emerald-400'
                                    : 'bg-slate-950/80 border-slate-700/80 hover:border-emerald-700'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleTestInBilling(t)}
                                  className="text-left flex-1 min-w-0"
                                >
                                  <div className="text-xs font-bold text-white truncate">
                                    {t.name}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {t.code} • {t.department} •{' '}
                                    <span className="text-emerald-400 font-bold">₹{t.price}</span>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  title="Toggle Favourite"
                                  onClick={() =>
                                    setFavoriteTestIds((prev) =>
                                      prev.includes(t.id)
                                        ? prev.filter((id) => id !== t.id)
                                        : [...prev, t.id]
                                    )
                                  }
                                  className="text-xs px-1.5 py-1 rounded text-amber-300 hover:bg-slate-800"
                                >
                                  {isFav ? '★' : '☆'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <form
                      onSubmit={handleSaveBill}
                      style={GREEN_RED_RADIANT_STYLE}
                      className="rounded-2xl p-5 space-y-4 h-fit shadow-xl"
                    >
                      <h2 className="text-base font-extrabold text-white border-b border-white/20 pb-2">
                        Generate Patient Bill
                      </h2>

                      <div>
                        <label className="block text-xs font-bold text-emerald-200 mb-1">
                          Select Enrolled Patient *
                        </label>
                        <select
                          required
                          value={selectedPatientIdForBilling}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setSelectedPatientIdForBilling(nextId);
                            const found = patients.find((x) => x.id === nextId);
                            if (found && found.tests?.length) {
                              setSelectedTests([...found.tests]);
                              setDiscountAmount(String(found.discount || 0));
                              setPaidAmount(String(found.paid_amount || 0));
                            }
                          }}
                          className={INPUT_FIELD_CLASS}
                        >
                          <option value="">-- Select Patient --</option>
                          {patients
                            .filter((p) => !p.is_cancelled)
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.reg_no} — {p.title} {p.patient_name} ({p.visit_date})
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {selectedTests.length === 0 ? (
                          <p className="text-xs text-slate-200/80">
                            Click tests on the left or open Packages to add to bill.
                          </p>
                        ) : (
                          selectedTests.map((st) => (
                            <div
                              key={st.id}
                              className="flex items-center justify-between gap-2 bg-slate-950/90 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                            >
                              <span className="truncate font-medium text-white flex-1">
                                {st.name}
                              </span>
                              <input
                                type="number"
                                value={st.price}
                                onChange={(e) =>
                                  updateSelectedTestPrice(st.id, Number(e.target.value))
                                }
                                className="w-20 rounded bg-slate-900 border border-slate-600 px-2 py-1 text-right text-emerald-300 font-bold"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedTests(selectedTests.filter((x) => x.id !== st.id))
                                }
                                className="text-red-400 font-bold px-1"
                              >
                                ✕
                              </button>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="border-t border-white/20 pt-3 space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-200">Subtotal:</span>
                          <span className="font-bold text-white">₹{subtotalAmount.toFixed(2)}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-200">Discount (₹):</span>
                          <input
                            type="number"
                            value={discountAmount}
                            onChange={(e) => setDiscountAmount(e.target.value)}
                            className="w-28 rounded bg-slate-950 border border-slate-600 px-2.5 py-1 text-right text-white focus:outline-none focus:border-emerald-400"
                          />
                        </div>

                        <div className="flex justify-between text-base font-extrabold text-emerald-300 pt-1 border-t border-white/20">
                          <span>Net Payable:</span>
                          <span>₹{netPayableAmount.toFixed(2)}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-200">Paid Now (₹):</span>
                          <input
                            type="number"
                            value={paidAmount}
                            onChange={(e) => setPaidAmount(e.target.value)}
                            className="w-28 rounded bg-slate-950 border border-slate-600 px-2.5 py-1 text-right text-emerald-300 font-bold focus:outline-none focus:border-emerald-400"
                          />
                        </div>

                        <div className="flex justify-between font-bold text-amber-300">
                          <span>Balance Due:</span>
                          <span>₹{balanceDueAmount.toFixed(2)}</span>
                        </div>

                        <div className="pt-1">
                          <label className="block text-xs text-slate-200 mb-1">Payment Mode</label>
                          <select
                            value={paymentMode}
                            onChange={(e) => setPaymentMode(e.target.value as any)}
                            className="w-full rounded-lg bg-slate-950 border border-slate-600 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                          >
                            <option value="Cash">Cash</option>
                            <option value="UPI">UPI</option>
                            <option value="Card">Card</option>
                            {planTier === 'pro' && <option value="B2B Credit">B2B Credit</option>}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <button
                          type="submit"
                          style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                          className="w-full py-2.5 rounded-xl font-extrabold text-sm text-white transition-transform hover:scale-[1.02]"
                        >
                          Save Bill &amp; Proceed
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTests([]);
                            setDiscountAmount('0');
                            setPaidAmount('0');
                            setSelectedPatientIdForBilling('');
                            setActiveTab('enrollment');
                          }}
                          style={RED_BLACK_RADIANT_BTN_STYLE}
                          className="w-full py-2 rounded-xl font-extrabold text-xs text-white transition-transform hover:scale-[1.02]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {activeTab === 'today' && (
                  <div className="bg-slate-900/90 border border-blue-900/50 rounded-2xl p-6 space-y-4 shadow-xl">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-white">
                          Today&apos;s Patient Summary ({todayStr})
                        </h2>
                        <p className="text-xs text-slate-400">
                          Enter results, clear Pending/Credit to Paid, and print or download reports, bills &amp; barcodes.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => generateBarcodeLabels(todaysPatients, labProfile.lab_name, false)}
                          style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                          className="px-3.5 py-2 rounded-xl text-xs font-extrabold text-white"
                        >
                          Print Batch Barcodes
                        </button>
                        <button
                          type="button"
                          onClick={() => generateBarcodeLabels(todaysPatients, labProfile.lab_name, true)}
                          style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                          className="px-3.5 py-2 rounded-xl text-xs font-extrabold text-white"
                        >
                          Download Batch Barcodes
                        </button>
                      </div>
                    </div>

                    {todaysPatients.length === 0 ? (
                      <p className="text-sm text-slate-400">No patients registered for today yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {todaysPatients.map((p) => {
                          const isReportMenuOpen = openReportMenuId === p.id;
                          const isBillMenuOpen = openBillMenuId === p.id;
                          const isBarcodeTokenMenuOpen = openBarcodeTokenMenuId === p.id;
                          const isEditDeleteMenuOpen = openEditDeleteMenuId === p.id;
                          const isPending = p.payment_status !== 'Paid';

                          return (
                            <div
                              key={p.id}
                              className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3"
                            >
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                                <div>
                                  <span className="font-mono text-xs font-bold text-blue-300 mr-2">
                                    {p.reg_no}
                                  </span>
                                  <span className="font-bold text-white text-base">
                                    {p.title} {p.patient_name}
                                  </span>
                                  <span className="text-xs text-slate-400 ml-2">
                                    ({p.age} {p.age_unit}/{p.gender}) • Dr: {p.referring_doctor}
                                    {p.phone ? ` • Mob: ${p.phone}` : ''}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="px-2.5 py-1 rounded-full bg-blue-950 border border-blue-700 text-blue-200 font-bold">
                                    {p.sample_status}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isPending) handleClearPendingCredit(p);
                                    }}
                                    title={
                                      isPending
                                        ? 'Click to Clear Pending / Credit & Mark Paid'
                                        : 'Paid'
                                    }
                                    className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-transform ${
                                      isPending
                                        ? 'bg-amber-950/90 border-amber-400 text-amber-200 hover:scale-[1.03] cursor-pointer'
                                        : 'bg-slate-900 border-slate-700 text-emerald-300'
                                    }`}
                                  >
                                    Net ₹{p.net_payable} ({p.payment_status})
                                    {isPending ? ' • Mark Paid' : ''}
                                  </button>
                                </div>
                              </div>

                              <div className="text-xs text-slate-300">
                                <strong>Tests:</strong>{' '}
                                {p.tests.length > 0
                                  ? p.tests.map((t) => t.name).join(', ')
                                  : 'No tests billed yet'}
                              </div>

                              <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 pt-1 relative">
                                <button
                                  type="button"
                                  onClick={() => openResultEntryModal(p)}
                                  style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                  className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap shrink-0 transition-transform hover:scale-[1.02]"
                                >
                                  {p.results_entered ? 'EDIT / VIEW RESULT' : 'ENTER TEST RESULT'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleWhatsAppShare(p)}
                                  style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                  className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap shrink-0 transition-transform hover:scale-[1.02]"
                                >
                                  WHATSAPP SHARE
                                </button>

                                <div className="relative shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenReportMenuId(isReportMenuOpen ? null : p.id);
                                      setOpenBillMenuId(null);
                                      setOpenBarcodeTokenMenuId(null);
                                      setOpenEditDeleteMenuId(null);
                                    }}
                                    style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                    className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap transition-transform hover:scale-[1.02]"
                                  >
                                    A4 PRINT/DOWNLOAD ▾
                                  </button>

                                  {isReportMenuOpen && (
                                    <div className="absolute left-0 mt-1.5 z-30 w-60 bg-slate-900 border border-yellow-400/70 rounded-xl p-2 space-y-1.5 shadow-2xl">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenReportMenuId(null);
                                          generateA4Report(p, labProfile, {
                                            withLetterhead: true,
                                            previousResults: getPreviousPatientResults(p),
                                          });
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-900/80 hover:bg-blue-700"
                                      >
                                        Print A4 (With Letterhead)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenReportMenuId(null);
                                          generateA4Report(p, labProfile, {
                                            withLetterhead: false,
                                            previousResults: getPreviousPatientResults(p),
                                          });
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-indigo-900/80 hover:bg-indigo-700"
                                      >
                                        Print A4 (Without Letterhead)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenReportMenuId(null);
                                          generateA4Report(p, labProfile, {
                                            withLetterhead: true,
                                            downloadOnly: true,
                                            previousResults: getPreviousPatientResults(p),
                                          });
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-yellow-200 bg-slate-800 hover:bg-slate-700"
                                      >
                                        Download A4 PDF (With Letterhead)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenReportMenuId(null);
                                          generateA4Report(p, labProfile, {
                                            withLetterhead: false,
                                            downloadOnly: true,
                                            previousResults: getPreviousPatientResults(p),
                                          });
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-yellow-200 bg-slate-800 hover:bg-slate-700"
                                      >
                                        Download A4 PDF (Without Letterhead)
                                      </button>
                                    </div>
                                  )}
                                </div>

                                <div className="relative shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenBillMenuId(isBillMenuOpen ? null : p.id);
                                      setOpenReportMenuId(null);
                                      setOpenBarcodeTokenMenuId(null);
                                      setOpenEditDeleteMenuId(null);
                                    }}
                                    style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                    className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap transition-transform hover:scale-[1.02]"
                                  >
                                    BILL ▾
                                  </button>

                                  {isBillMenuOpen && (
                                    <div className="absolute left-0 mt-1.5 z-30 w-52 bg-slate-900 border border-yellow-400/70 rounded-xl p-2 space-y-1.5 shadow-2xl">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenBillMenuId(null);
                                          generateBillInvoice(p, labProfile, {
                                            size: 'A4',
                                            withLetterhead: true,
                                            downloadOnly: false,
                                          });
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-900/80 hover:bg-blue-700"
                                      >
                                        Print A4 Bill
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenBillMenuId(null);
                                          generateBillInvoice(p, labProfile, {
                                            size: 'A5',
                                            withLetterhead: true,
                                            downloadOnly: false,
                                          });
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-900/80 hover:bg-blue-700"
                                      >
                                        Print A5 Bill
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenBillMenuId(null);
                                          generateBillInvoice(p, labProfile, {
                                            size: 'A4',
                                            withLetterhead: true,
                                            downloadOnly: true,
                                          });
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-yellow-200 bg-slate-800 hover:bg-slate-700"
                                      >
                                        Download A4 Bill
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenBillMenuId(null);
                                          generateBillInvoice(p, labProfile, {
                                            size: 'A5',
                                            withLetterhead: true,
                                            downloadOnly: true,
                                          });
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-yellow-200 bg-slate-800 hover:bg-slate-700"
                                      >
                                        Download A5 Bill
                                      </button>
                                    </div>
                                  )}
                                </div>

                                <div className="relative shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenBarcodeTokenMenuId(isBarcodeTokenMenuOpen ? null : p.id);
                                      setOpenReportMenuId(null);
                                      setOpenBillMenuId(null);
                                      setOpenEditDeleteMenuId(null);
                                    }}
                                    style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                    className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap transition-transform hover:scale-[1.02]"
                                  >
                                    BARCODE / TOKEN ▾
                                  </button>

                                  {isBarcodeTokenMenuOpen && (
                                    <div className="absolute left-0 mt-1.5 z-30 w-52 bg-slate-900 border border-yellow-400/70 rounded-xl p-2 space-y-1.5 shadow-2xl">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenBarcodeTokenMenuId(null);
                                          generateBarcodeLabels([p], labProfile.lab_name, false);
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-900/80 hover:bg-blue-700"
                                      >
                                        Print Barcode
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenBarcodeTokenMenuId(null);
                                          generateBarcodeLabels([p], labProfile.lab_name, true);
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-yellow-200 bg-slate-800 hover:bg-slate-700"
                                      >
                                        Download Barcode
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenBarcodeTokenMenuId(null);
                                          generateSampleCollectionSlip(p, labProfile.lab_name, false);
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-indigo-900/80 hover:bg-indigo-700"
                                      >
                                        Print Token Slip
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenBarcodeTokenMenuId(null);
                                          generateSampleCollectionSlip(p, labProfile.lab_name, true);
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-yellow-200 bg-slate-800 hover:bg-slate-700"
                                      >
                                        Download Token Slip
                                      </button>
                                    </div>
                                  )}
                                </div>

                                <div className="relative shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenEditDeleteMenuId(isEditDeleteMenuOpen ? null : p.id);
                                      setOpenReportMenuId(null);
                                      setOpenBillMenuId(null);
                                      setOpenBarcodeTokenMenuId(null);
                                    }}
                                    style={RED_BLACK_RADIANT_BTN_STYLE}
                                    className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap transition-transform hover:scale-[1.02]"
                                  >
                                    EDIT/DELETE ▾
                                  </button>

                                  {isEditDeleteMenuOpen && (
                                    <div className="absolute right-0 mt-1.5 z-30 w-56 bg-slate-950 border border-red-500/70 rounded-xl p-2 space-y-1.5 shadow-2xl">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenEditDeleteMenuId(null);
                                          handleAddMoreTestsForPatient(p);
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-red-950/80 hover:bg-red-800"
                                      >
                                        + Add More Test
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenEditDeleteMenuId(null);
                                          openEditPatientModal(p);
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-red-950/80 hover:bg-red-800"
                                      >
                                        ✎ Edit Patient Details
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenEditDeleteMenuId(null);
                                          setCancellingPatient(p);
                                        }}
                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-red-200 bg-red-900/70 hover:bg-red-700"
                                      >
                                        🗑 Delete Patient (With Reason)
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'history' && (
                  <div className="bg-slate-900/90 border border-blue-900/50 rounded-2xl p-6 space-y-4 shadow-xl">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-white">
                          Patient Summary Details ({archivedPatients.length} Records)
                        </h2>
                        <p className="text-xs text-slate-400">
                          Date-wise list — click any patient name to open details, billing, results &amp; actions.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="date"
                          value={historyDateFilter}
                          onChange={(e) => setHistoryDateFilter(e.target.value)}
                          className="rounded-lg bg-slate-950 border border-slate-600/90 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                        />
                        {historyDateFilter && (
                          <button
                            type="button"
                            onClick={() => setHistoryDateFilter('')}
                            className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-300"
                          >
                            All Dates
                          </button>
                        )}
                        <input
                          type="text"
                          value={historySearch}
                          onChange={(e) => setHistorySearch(e.target.value)}
                          placeholder="Search patient, Reg No, phone..."
                          className="rounded-lg bg-slate-950 border border-slate-600/90 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                    </div>

                    {groupedHistoryByDate.length === 0 ? (
                      <p className="text-sm text-slate-400">No patient records found.</p>
                    ) : (
                      <div className="space-y-4">
                        {groupedHistoryByDate.map(([dateKey, datePatients]) => {
                          const isDateCollapsed = Boolean(collapsedHistoryDates[dateKey]);
                          const dateTotal = datePatients.reduce(
                            (sum, item) => sum + Number(item.net_payable || 0),
                            0
                          );

                          return (
                            <div
                              key={dateKey}
                              className="rounded-2xl border border-slate-800 bg-slate-950/80 overflow-hidden"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setCollapsedHistoryDates((prev) => ({
                                    ...prev,
                                    [dateKey]: !prev[dateKey],
                                  }))
                                }
                                className="w-full px-4 py-3 bg-slate-900/95 hover:bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 text-left"
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="text-xs font-black text-emerald-400">
                                    {isDateCollapsed ? '▶' : '▼'}
                                  </span>
                                  <span className="font-mono text-sm font-extrabold text-white">
                                    {dateKey}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-950 border border-blue-700 text-blue-200">
                                    {datePatients.length}{' '}
                                    {datePatients.length === 1 ? 'patient' : 'patients'}
                                  </span>
                                </div>
                                <span className="text-xs font-bold text-emerald-300">
                                  Day Total: ₹{dateTotal.toFixed(0)}
                                </span>
                              </button>

                              {!isDateCollapsed && (
                                <div className="divide-y divide-slate-800/80">
                                  {datePatients.map((p, idx) => {
                                    const isOpen = expandedSummaryPatientId === p.id;
                                    const isHistoryMenuOpen = openHistoryReportMenuId === p.id;

                                    return (
                                      <div key={p.id} className="p-3.5 space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                                            <span className="text-xs font-mono text-slate-500 w-5">
                                              {idx + 1}.
                                            </span>
                                            <span className="font-mono text-[11px] font-bold text-blue-300 bg-blue-950/70 border border-blue-800/80 px-2 py-0.5 rounded">
                                              {p.reg_no}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setExpandedSummaryPatientId(isOpen ? null : p.id)
                                              }
                                              className="text-left font-extrabold text-sm sm:text-base text-emerald-300 hover:text-white underline-offset-4 hover:underline cursor-pointer"
                                            >
                                              {p.title} {p.patient_name}
                                            </button>
                                            <span className="text-xs text-slate-400">
                                              ({p.age} {p.age_unit} / {p.gender})
                                            </span>
                                          </div>

                                          <div className="flex items-center gap-2 text-xs">
                                            <span className="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-slate-200 font-semibold">
                                              Net ₹{Number(p.net_payable || 0).toFixed(0)} •{' '}
                                              <span
                                                className={
                                                  p.payment_status === 'Paid'
                                                    ? 'text-emerald-400'
                                                    : 'text-amber-300'
                                                }
                                              >
                                                {p.payment_status}
                                              </span>
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setExpandedSummaryPatientId(isOpen ? null : p.id)
                                              }
                                              className="text-xs font-bold text-slate-400 hover:text-white px-2 py-1"
                                            >
                                              {isOpen ? 'Close ▲' : 'Open ▼'}
                                            </button>
                                          </div>
                                        </div>

                                        {isOpen && (
                                          <div className="rounded-xl border border-slate-700/90 bg-slate-900/95 p-4 space-y-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                                              <div className="text-xs text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                                                <span>
                                                  <strong className="text-slate-400">Type:</strong>{' '}
                                                  {p.patient_type}
                                                  {p.b2b_partner_name
                                                    ? ` • ${p.b2b_partner_name}`
                                                    : ''}
                                                </span>
                                                <span>
                                                  <strong className="text-slate-400">Mobile:</strong>{' '}
                                                  {p.phone || '—'}
                                                </span>
                                                <span>
                                                  <strong className="text-slate-400">Address:</strong>{' '}
                                                  {p.address || '—'}
                                                </span>
                                                <span>
                                                  <strong className="text-slate-400">Doctor:</strong>{' '}
                                                  {p.referring_doctor || 'Self'}
                                                </span>
                                                <span>
                                                  <strong className="text-slate-400">Status:</strong>{' '}
                                                  <span className="text-blue-300 font-semibold">
                                                    {p.sample_status}
                                                  </span>
                                                </span>
                                              </div>

                                              <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={() => openResultEntryModal(p)}
                                                  style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                                  className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap"
                                                >
                                                  {p.results_entered
                                                    ? 'EDIT / VIEW RESULT'
                                                    : 'ENTER RESULT'}
                                                </button>

                                                <div className="relative">
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setOpenHistoryReportMenuId(
                                                        isHistoryMenuOpen ? null : p.id
                                                      )
                                                    }
                                                    style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white"
                                                  >
                                                    A4 Report ▾
                                                  </button>

                                                  {isHistoryMenuOpen && (
                                                    <div className="absolute right-0 mt-1.5 z-30 w-56 bg-slate-900 border border-blue-400/60 rounded-xl p-2 space-y-1.5 shadow-2xl text-left">
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setOpenHistoryReportMenuId(null);
                                                          generateA4Report(p, labProfile, {
                                                            withLetterhead: true,
                                                            previousResults:
                                                              getPreviousPatientResults(p),
                                                          });
                                                        }}
                                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-900/70 hover:bg-blue-700"
                                                      >
                                                        Print A4 (With Letterhead)
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setOpenHistoryReportMenuId(null);
                                                          generateA4Report(p, labProfile, {
                                                            withLetterhead: false,
                                                            previousResults:
                                                              getPreviousPatientResults(p),
                                                          });
                                                        }}
                                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-indigo-900/70 hover:bg-indigo-700"
                                                      >
                                                        Print A4 (Without Letterhead)
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setOpenHistoryReportMenuId(null);
                                                          generateA4Report(p, labProfile, {
                                                            withLetterhead: true,
                                                            downloadOnly: true,
                                                            previousResults:
                                                              getPreviousPatientResults(p),
                                                          });
                                                        }}
                                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-yellow-200 bg-slate-800 hover:bg-slate-700"
                                                      >
                                                        Download A4 PDF (With Letterhead)
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setOpenHistoryReportMenuId(null);
                                                          generateA4Report(p, labProfile, {
                                                            withLetterhead: false,
                                                            downloadOnly: true,
                                                            previousResults:
                                                              getPreviousPatientResults(p),
                                                          });
                                                        }}
                                                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold text-yellow-200 bg-slate-800 hover:bg-slate-700"
                                                      >
                                                        Download A4 PDF (Without Letterhead)
                                                      </button>
                                                    </div>
                                                  )}
                                                </div>

                                                <button
                                                  type="button"
                                                  onClick={() => handleWhatsAppShare(p)}
                                                  style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white"
                                                >
                                                  WhatsApp
                                                </button>
                                              </div>
                                            </div>

                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-slate-800 pb-3">
                                              <div>
                                                <span className="text-slate-400 block">
                                                  Subtotal / Discount
                                                </span>
                                                <strong className="text-white">
                                                  ₹{Number(p.subtotal || 0).toFixed(2)} / -₹
                                                  {Number(p.discount || 0).toFixed(2)}
                                                </strong>
                                              </div>
                                              <div>
                                                <span className="text-slate-400 block">
                                                  Net / Paid / Due
                                                </span>
                                                <strong className="text-emerald-300">
                                                  ₹{Number(p.net_payable || 0).toFixed(2)} / ₹
                                                  {Number(p.paid_amount || 0).toFixed(2)} / ₹
                                                  {Number(p.balance_due || 0).toFixed(2)}
                                                </strong>
                                              </div>
                                              <div>
                                                <span className="text-slate-400 block">
                                                  Sample Collected
                                                </span>
                                                <strong className="text-slate-200">
                                                  {p.sample_collected_at
                                                    ? new Date(p.sample_collected_at).toLocaleString()
                                                    : p.visit_date}
                                                </strong>
                                              </div>
                                              <div>
                                                <span className="text-slate-400 block">
                                                  Report Generated
                                                </span>
                                                <strong className="text-slate-200">
                                                  {p.report_generated_at
                                                    ? new Date(p.report_generated_at).toLocaleString()
                                                    : 'Pending'}
                                                </strong>
                                              </div>
                                            </div>

                                            <div className="text-xs text-slate-300">
                                              <strong>Investigations ({p.tests.length}):</strong>{' '}
                                              {p.tests
                                                .map((t) => `${t.name} (₹${t.price})`)
                                                .join(', ') || '—'}
                                            </div>

                                            <div className="space-y-2">
                                              <div className="text-xs font-bold uppercase text-blue-300">
                                                Complete Parameter &amp; Result Summary
                                              </div>
                                              {p.tests.length === 0 ? (
                                                <p className="text-xs text-slate-400">
                                                  No tests billed for this patient yet.
                                                </p>
                                              ) : (
                                                p.tests.map((test) => (
                                                  <div
                                                    key={test.id}
                                                    className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-1.5"
                                                  >
                                                    <div className="text-xs font-bold text-emerald-300">
                                                      {test.name} ({test.department} •{' '}
                                                      {test.sampleType})
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                                                      {test.parameters.map((param) => {
                                                        const val = p.results?.[param.id] ?? '';
                                                        const flag = evaluateParameterFlag(
                                                          val,
                                                          param,
                                                          p.gender,
                                                          Number(p.age) || undefined
                                                        );
                                                        const isAbn = Boolean(val) && flag !== 'N';
                                                        return (
                                                          <div
                                                            key={param.id}
                                                            className={`rounded px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                                                              isAbn
                                                                ? 'bg-red-950/60 border-red-500/60 text-white'
                                                                : 'bg-slate-900 border-slate-800 text-slate-200'
                                                            }`}
                                                          >
                                                            <span className="truncate">
                                                              {param.name}:
                                                            </span>
                                                            <span
                                                              className={
                                                                isAbn
                                                                  ? 'font-bold shrink-0 text-white'
                                                                  : 'font-normal shrink-0 text-slate-200'
                                                              }
                                                            >
                                                              {val || 'Pending'} {param.unit}
                                                              {isAbn && (
                                                                <span className="ml-1.5 text-red-400 font-black">
                                                                  [{flag}]
                                                                </span>
                                                              )}
                                                            </span>
                                                          </div>
                                                        );
                                                      })}
                                                    </div>
                                                  </div>
                                                ))
                                              )}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'referral_income' && (
                  <div className="bg-slate-900/90 border border-blue-900/50 rounded-2xl p-6 space-y-5 shadow-xl">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                      <div>
                        <h2 className="text-lg font-bold text-white">
                          Doctor Referral &amp; Monthly Income
                        </h2>
                        <p className="text-xs text-slate-400">
                          Switch between Doctor Referrals (including Self) and Monthly Lab Income.
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setReferralSubView('referrals')}
                          style={
                            referralSubView === 'referrals'
                              ? GREEN_BLACK_RADIANT_ACTIVE_STYLE
                              : GREEN_BLACK_RADIANT_STYLE
                          }
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white"
                        >
                          Doctor Referral
                        </button>
                        <button
                          type="button"
                          onClick={() => setReferralSubView('income')}
                          style={
                            referralSubView === 'income'
                              ? GREEN_BLACK_RADIANT_ACTIVE_STYLE
                              : GREEN_BLACK_RADIANT_STYLE
                          }
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white"
                        >
                          Monthly Income
                        </button>
                      </div>
                    </div>

                    {referralSubView === 'referrals' ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm border-collapse">
                          <thead>
                            <tr className="border-b border-slate-800 text-blue-300 text-xs uppercase">
                              <th className="py-2.5 px-3">Month</th>
                              <th className="py-2.5 px-3">Referring Doctor</th>
                              <th className="py-2.5 px-3">Patients</th>
                              <th className="py-2.5 px-3">Referred Bill Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800">
                            {referralRows.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="py-4 px-3 text-slate-400 text-xs">
                                  No patient entries recorded yet.
                                </td>
                              </tr>
                            ) : (
                              referralRows.map((row) => (
                                <tr
                                  key={`${row.monthKey}-${row.doctorName}`}
                                  className="hover:bg-slate-800/40"
                                >
                                  <td className="py-2.5 px-3 font-mono text-xs text-blue-300">
                                    {row.monthKey}
                                  </td>
                                  <td className="py-2.5 px-3 font-bold text-white">
                                    {row.doctorName}
                                  </td>
                                  <td className="py-2.5 px-3">{row.patientCount}</td>
                                  <td className="py-2.5 px-3 text-emerald-300 font-semibold">
                                    ₹{row.totalBillAmount.toFixed(2)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              exportPatientsToCsv(
                                patients,
                                `DRN_Lab_Report_${getTodayIso()}.csv`
                              )
                            }
                            style={GREEN_BLACK_RADIANT_STYLE}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold text-white"
                          >
                            Download CSV Backup
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const blob = new Blob(
                                [JSON.stringify({ labProfile, patients, b2bPartners }, null, 2)],
                                { type: 'application/json' }
                              );
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `DRN_Full_Backup_${getTodayIso()}.json`;
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            style={GREEN_BLACK_RADIANT_STYLE}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold text-white"
                          >
                            Download Full Backup (.JSON)
                          </button>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm border-collapse">
                            <thead>
                              <tr className="border-b border-slate-800 text-blue-300 text-xs uppercase">
                                <th className="py-2.5 px-3">Month</th>
                                <th className="py-2.5 px-3">Patients</th>
                                <th className="py-2.5 px-3">Billed Total</th>
                                <th className="py-2.5 px-3">Collected</th>
                                <th className="py-2.5 px-3">Pending Due</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {monthlyIncomeSummary.length === 0 ? (
                                <tr>
                                  <td colSpan={5} className="py-4 px-3 text-slate-400 text-xs">
                                    No monthly income records yet.
                                  </td>
                                </tr>
                              ) : (
                                monthlyIncomeSummary.map((m) => (
                                  <tr key={m.month} className="hover:bg-slate-800/40">
                                    <td className="py-2.5 px-3 font-mono font-bold text-blue-300">
                                      {m.month}
                                    </td>
                                    <td className="py-2.5 px-3">{m.patientsCount}</td>
                                    <td className="py-2.5 px-3 font-bold text-white">
                                      ₹{m.billedTotal.toFixed(2)}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-emerald-400">
                                      ₹{m.collectedTotal.toFixed(2)}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-amber-400">
                                      ₹{m.dueTotal.toFixed(2)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'settings' && (
                  <form
                    onSubmit={handleSaveLabBrandingSettings}
                    className="bg-slate-900/90 border border-blue-900/50 rounded-2xl p-6 space-y-6 shadow-xl"
                  >
                    <h2 className="text-lg font-bold text-white border-b border-slate-800 pb-2">
                      Letterhead Branding, ISO / Certificate Logo, Timings &amp; Signatures
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-blue-300 mb-1">
                            Lab Name on Letterhead (Big Letters)
                          </label>
                          <input
                            type="text"
                            value={labProfile.print_lab_name || ''}
                            onChange={(e) =>
                              setLabProfile({ ...labProfile, print_lab_name: e.target.value })
                            }
                            className={INPUT_FIELD_CLASS}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-blue-300 mb-1">
                              Lab Name Font Style (Letterhead)
                            </label>
                            <select
                              value={labProfile.lab_name_font || 'Arial, Helvetica, sans-serif'}
                              onChange={(e) =>
                                setLabProfile({ ...labProfile, lab_name_font: e.target.value })
                              }
                              className={INPUT_FIELD_CLASS}
                            >
                              {LAB_NAME_FONT_OPTIONS.map((f) => (
                                <option key={f.value} value={f.value}>
                                  {f.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-blue-300 mb-1">
                              Lab Name Color (Letterhead)
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={labProfile.lab_name_color || '#1e3a8a'}
                                onChange={(e) =>
                                  setLabProfile({ ...labProfile, lab_name_color: e.target.value })
                                }
                                className="h-9 w-12 rounded border border-slate-600 bg-slate-950 cursor-pointer"
                              />
                              <select
                                value={labProfile.lab_name_color || '#1e3a8a'}
                                onChange={(e) =>
                                  setLabProfile({ ...labProfile, lab_name_color: e.target.value })
                                }
                                className={INPUT_FIELD_CLASS}
                              >
                                {LAB_NAME_COLOR_PRESETS.map((c) => (
                                  <option key={c.hex} value={c.hex}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl bg-white p-3 border border-slate-300">
                          <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Letterhead Lab Name Live Preview:
                          </div>
                          <div
                            style={{
                              fontFamily:
                                labProfile.lab_name_font || 'Arial, Helvetica, sans-serif',
                              color: labProfile.lab_name_color || '#1e3a8a',
                            }}
                            className="text-lg font-black tracking-wide uppercase"
                          >
                            {labProfile.print_lab_name || labProfile.lab_name}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Lab Address (Shown Under Lab Name)
                        </label>
                        <input
                          type="text"
                          value={labProfile.address || ''}
                          onChange={(e) =>
                            setLabProfile({ ...labProfile, address: e.target.value })
                          }
                          className={INPUT_FIELD_CLASS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                      <div className="bg-slate-950 border border-slate-700/80 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-blue-300">
                            Lab Logo (Left of Lab Name)
                          </span>
                          {labProfile.logo_url && (
                            <button
                              type="button"
                              onClick={() => setLabProfile({ ...labProfile, logo_url: '' })}
                              className="px-2.5 py-1 rounded bg-red-950 border border-red-500/70 text-xs font-bold text-red-200 hover:bg-red-900"
                            >
                              Delete Logo
                            </button>
                          )}
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(e, 'logo_url', false)}
                          className="w-full text-xs text-slate-300"
                        />
                        {labProfile.logo_url && (
                          <img
                            src={labProfile.logo_url}
                            alt="Lab Logo Preview"
                            className="h-14 object-contain rounded p-1"
                          />
                        )}
                      </div>

                      <div className="bg-slate-950 border border-slate-700/80 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-amber-300">
                            ISO / Certificate Logo (Front of Lab Name)
                          </span>
                          {labProfile.iso_logo_url && (
                            <button
                              type="button"
                              onClick={() => setLabProfile({ ...labProfile, iso_logo_url: '' })}
                              className="px-2.5 py-1 rounded bg-red-950 border border-red-500/70 text-xs font-bold text-red-200 hover:bg-red-900"
                            >
                              Delete ISO Logo
                            </button>
                          )}
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(e, 'iso_logo_url', false)}
                          className="w-full text-xs text-slate-300"
                        />
                        {labProfile.iso_logo_url && (
                          <img
                            src={labProfile.iso_logo_url}
                            alt="ISO Logo Preview"
                            className="h-14 object-contain rounded p-1"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Mobile No. (Bottom Letterhead Bar)
                        </label>
                        <input
                          type="text"
                          value={labProfile.phone || ''}
                          onChange={(e) => setLabProfile({ ...labProfile, phone: e.target.value })}
                          placeholder="e.g. 9845980908"
                          className={INPUT_FIELD_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Mon – Sat Opening &amp; Closing Time
                        </label>
                        <input
                          type="text"
                          value={labProfile.timings_mon_sat || ''}
                          onChange={(e) =>
                            setLabProfile({ ...labProfile, timings_mon_sat: e.target.value })
                          }
                          placeholder="e.g. 7:30 AM – 8:30 PM"
                          className={INPUT_FIELD_CLASS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-blue-300 mb-1">
                          Sunday Opening &amp; Closing Time
                        </label>
                        <input
                          type="text"
                          value={labProfile.timings_sunday || ''}
                          onChange={(e) =>
                            setLabProfile({ ...labProfile, timings_sunday: e.target.value })
                          }
                          placeholder="e.g. 8:00 AM – 1:00 PM"
                          className={INPUT_FIELD_CLASS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                      <div className="bg-slate-950 border border-slate-700/80 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-blue-300">Lab Technologist</span>
                          {labProfile.tech_signature_url && (
                            <button
                              type="button"
                              onClick={() => setLabProfile({ ...labProfile, tech_signature_url: '' })}
                              className="px-2.5 py-0.5 rounded bg-red-950 border border-red-500/70 text-[11px] font-bold text-red-200"
                            >
                              Delete Signature
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          placeholder="Technologist Name & Qualification"
                          value={labProfile.tech_name || ''}
                          onChange={(e) =>
                            setLabProfile({ ...labProfile, tech_name: e.target.value })
                          }
                          className={INPUT_FIELD_CLASS}
                        />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(e, 'tech_signature_url', true)}
                          className="text-xs text-slate-300"
                        />
                        {labProfile.tech_signature_url && (
                          <img
                            src={labProfile.tech_signature_url}
                            alt="Tech Signature"
                            className="h-10 object-contain bg-slate-900 rounded p-1"
                          />
                        )}
                      </div>

                      <div className="bg-slate-950 border border-slate-700/80 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-blue-300">
                            Consultant Pathologist
                          </span>
                          {labProfile.pathologist_signature_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setLabProfile({ ...labProfile, pathologist_signature_url: '' })
                              }
                              className="px-2.5 py-0.5 rounded bg-red-950 border border-red-500/70 text-[11px] font-bold text-red-200"
                            >
                              Delete Signature
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          placeholder="Pathologist Name (e.g. Dr. ... MD Pathology)"
                          value={labProfile.pathologist_name || ''}
                          onChange={(e) =>
                            setLabProfile({ ...labProfile, pathologist_name: e.target.value })
                          }
                          className={INPUT_FIELD_CLASS}
                        />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(e, 'pathologist_signature_url', true)}
                          className="text-xs text-slate-300"
                        />
                        {labProfile.pathologist_signature_url && (
                          <img
                            src={labProfile.pathologist_signature_url}
                            alt="Pathologist Signature"
                            className="h-10 object-contain bg-slate-900 rounded p-1"
                          />
                        )}
                      </div>

                      <div className="bg-slate-950 border border-slate-700/80 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-blue-300">
                            Microbiologist (Optional)
                          </span>
                          {labProfile.microbiologist_signature_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setLabProfile({ ...labProfile, microbiologist_signature_url: '' })
                              }
                              className="px-2.5 py-0.5 rounded bg-red-950 border border-red-500/70 text-[11px] font-bold text-red-200"
                            >
                              Delete Signature
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          placeholder="Microbiologist Name"
                          value={labProfile.microbiologist_name || ''}
                          onChange={(e) =>
                            setLabProfile({ ...labProfile, microbiologist_name: e.target.value })
                          }
                          className={INPUT_FIELD_CLASS}
                        />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(e, 'microbiologist_signature_url', true)}
                          className="text-xs text-slate-300"
                        />
                        {labProfile.microbiologist_signature_url && (
                          <img
                            src={labProfile.microbiologist_signature_url}
                            alt="Microbiologist Signature"
                            className="h-10 object-contain bg-slate-900 rounded p-1"
                          />
                        )}
                      </div>

                      <div className="bg-slate-950 border border-slate-700/80 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-blue-300">
                            Biochemist (Optional)
                          </span>
                          {labProfile.biochemist_signature_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setLabProfile({ ...labProfile, biochemist_signature_url: '' })
                              }
                              className="px-2.5 py-0.5 rounded bg-red-950 border border-red-500/70 text-[11px] font-bold text-red-200"
                            >
                              Delete Signature
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          placeholder="Biochemist Name"
                          value={labProfile.biochemist_name || ''}
                          onChange={(e) =>
                            setLabProfile({ ...labProfile, biochemist_name: e.target.value })
                          }
                          className={INPUT_FIELD_CLASS}
                        />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(e, 'biochemist_signature_url', true)}
                          className="text-xs text-slate-300"
                        />
                        {labProfile.biochemist_signature_url && (
                          <img
                            src={labProfile.biochemist_signature_url}
                            alt="Biochemist Signature"
                            className="h-10 object-contain bg-slate-900 rounded p-1"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                        className="px-6 py-2.5 rounded-xl font-extrabold text-sm text-white transition-transform hover:scale-[1.02]"
                      >
                        Save Branding &amp; Signatures
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </>
        )}

        {showBillCalcModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-sky-500/70 rounded-2xl p-5 md:p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    Bill Calculate — Instant Price Estimate (No Save)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Select tests or packages to quote total cost to a patient without creating a bill.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBillCalcModal(false)}
                  className="btn-radiant-danger px-3 py-1 rounded-lg text-xs font-bold text-white"
                >
                  ✕ Close
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={calcSearch}
                    onChange={(e) => setCalcSearch(e.target.value)}
                    placeholder="Search test name or code..."
                    className={INPUT_FIELD_CLASS}
                  />
                  <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                    {calcFilteredTests.map((t) => {
                      const isPicked = calcSelectedTests.some((x) => x.id === t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            if (isPicked) {
                              setCalcSelectedTests(
                                calcSelectedTests.filter((x) => x.id !== t.id)
                              );
                            } else {
                              setCalcSelectedTests([
                                ...calcSelectedTests,
                                {
                                  id: t.id,
                                  code: t.code,
                                  name: t.name,
                                  department: t.department,
                                  price: t.price,
                                  sampleType: t.sampleType,
                                  parameters: t.parameters,
                                },
                              ]);
                            }
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between ${
                            isPicked
                              ? 'bg-emerald-950/80 border-emerald-400 text-white'
                              : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-sky-500'
                          }`}
                        >
                          <span className="font-bold truncate pr-2">{t.name}</span>
                          <span className="font-extrabold text-emerald-400 shrink-0">
                            ₹{t.price}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  style={SKY_RED_GRADIENT_BTN_STYLE}
                  className="rounded-xl p-4 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between border-b border-white/25 pb-1.5">
                      <span className="text-xs font-extrabold uppercase text-white">
                        Selected Tests ({calcSelectedTests.length})
                      </span>
                      {calcSelectedTests.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCalcSelectedTests([]);
                            setCalcDiscount('0');
                          }}
                          className="text-[11px] font-bold underline text-white"
                        >
                          Clear All
                        </button>
                      )}
                    </div>

                    <div className="max-h-44 overflow-y-auto space-y-1.5">
                      {calcSelectedTests.length === 0 ? (
                        <p className="text-xs text-white/85">
                          Click tests on the left to calculate bill total.
                        </p>
                      ) : (
                        calcSelectedTests.map((st) => (
                          <div
                            key={st.id}
                            className="flex items-center justify-between bg-slate-950/85 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          >
                            <span className="truncate pr-2">{st.name}</span>
                            <span className="font-bold text-emerald-300 shrink-0">
                              ₹{st.price}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="bg-slate-950/90 rounded-xl p-3 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>Subtotal:</span>
                      <span className="font-bold text-white">₹{calcSubtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>Discount (₹):</span>
                      <input
                        type="number"
                        value={calcDiscount}
                        onChange={(e) => setCalcDiscount(e.target.value)}
                        className="w-24 rounded bg-slate-900 border border-slate-700 px-2 py-1 text-right text-white"
                      />
                    </div>
                    <div className="flex justify-between text-base font-black text-emerald-300 border-t border-slate-800 pt-1.5">
                      <span>Estimated Total:</span>
                      <span>₹{calcNetTotal.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {editingPatient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
            <form
              onSubmit={handleSaveEditedPatient}
              className="bg-slate-900 border border-blue-600 rounded-2xl p-6 max-w-xl w-full space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="text-lg font-bold text-white">
                  Edit Patient Details — {editingPatient.reg_no}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingPatient(null)}
                  className="btn-radiant-danger px-2.5 py-1 rounded text-xs font-bold text-white"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-blue-300 mb-1">Title</label>
                  <select
                    value={editPatTitle}
                    onChange={(e) => setEditPatTitle(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  >
                    <option>Mr.</option>
                    <option>Mrs.</option>
                    <option>Ms.</option>
                    <option>Master</option>
                    <option>Baby</option>
                    <option>Dr.</option>
                    <option>Mx.</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-blue-300 mb-1">Patient Name *</label>
                  <input
                    type="text"
                    required
                    value={editPatName}
                    onChange={(e) => setEditPatName(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-blue-300 mb-1">Age</label>
                  <input
                    type="number"
                    value={editPatAge}
                    onChange={(e) => setEditPatAge(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs text-blue-300 mb-1">Unit</label>
                  <select
                    value={editPatAgeUnit}
                    onChange={(e) => setEditPatAgeUnit(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  >
                    <option>Years</option>
                    <option>Months</option>
                    <option>Days</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-blue-300 mb-1">Gender</label>
                  <select
                    value={editPatGender}
                    onChange={(e) => setEditPatGender(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  >
                    <option>Male</option>
                    <option>Female</option>
                    <option>Transgender</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-blue-300 mb-1">Mobile</label>
                  <input
                    type="text"
                    value={editPatPhone}
                    onChange={(e) => setEditPatPhone(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs text-blue-300 mb-1">Place / Address</label>
                  <input
                    type="text"
                    value={editPatAddress}
                    onChange={(e) => setEditPatAddress(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs text-blue-300 mb-1">Referring Doctor</label>
                  <input
                    type="text"
                    value={editPatDoctor}
                    onChange={(e) => setEditPatDoctor(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPatient(null)}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-slate-300 bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                  className="px-5 py-2 rounded-lg text-xs font-extrabold text-white"
                >
                  Save Patient Details
                </button>
              </div>
            </form>
          </div>
        )}

        {activeResultPatient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 md:p-6 overflow-y-auto">
            <div className="bg-slate-900 border border-blue-700 rounded-2xl p-5 md:p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Test Result Entry — {activeResultPatient.title} {activeResultPatient.patient_name}{' '}
                    ({activeResultPatient.reg_no})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Age/Gender: {activeResultPatient.age} {activeResultPatient.age_unit} /{' '}
                    {activeResultPatient.gender} • Auto-flags H / L / Critical / Positive
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveResultPatient(null)}
                  className="btn-radiant-danger px-3 py-1.5 rounded-lg text-xs font-bold text-white"
                >
                  Close
                </button>
              </div>

              <div className="bg-slate-950 border border-blue-900/60 rounded-xl p-3 space-y-2">
                <div className="text-xs font-bold text-blue-300">
                  Pull Results from Analyzer / Machine (Paste machine reading string like &quot;Hb: 14.2, FBS: 92&quot;)
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={machinePortText}
                    onChange={(e) => setMachinePortText(e.target.value)}
                    placeholder="Paste analyzer output or test:value pairs..."
                    className={INPUT_FIELD_CLASS}
                  />
                  <button
                    type="button"
                    onClick={handlePullFromMachine}
                    style={GREEN_BLACK_RADIANT_STYLE}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white whitespace-nowrap"
                  >
                    Pull From Machine
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {activeResultPatient.tests.map((test) => (
                  <div
                    key={test.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2"
                  >
                    <div className="font-bold text-sm text-blue-300">{test.name}</div>
                    {test.parameters.map((param) => {
                      const currentVal = draftResults[param.id] ?? '';
                      const flag = evaluateParameterFlag(
                        currentVal,
                        param,
                        activeResultPatient.gender,
                        Number(activeResultPatient.age) || undefined
                      );
                      const isAbnormal = Boolean(currentVal) && flag !== 'N';
                      const prevResults = getPreviousPatientResults(activeResultPatient);
                      const prevVal = prevResults?.[param.id];

                      return (
                        <div
                          key={param.id}
                          className={`grid grid-cols-1 sm:grid-cols-12 items-center gap-2 py-1.5 px-2 rounded border-b border-slate-900 last:border-0 ${
                            isAbnormal ? 'bg-red-950/50' : ''
                          }`}
                        >
                          <div
                            className={`sm:col-span-4 text-xs ${
                              isAbnormal ? 'font-black text-white' : 'font-normal text-slate-200'
                            }`}
                          >
                            {param.name}
                            {prevVal && (
                              <div className="text-[10px] text-slate-400 font-normal">
                                Last Visit: {prevVal} {param.unit}
                              </div>
                            )}
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              value={currentVal}
                              onChange={(e) =>
                                setDraftResults({ ...draftResults, [param.id]: e.target.value })
                              }
                              placeholder="Enter value"
                              className={`w-full rounded bg-slate-900 border px-2.5 py-1 text-xs text-white focus:outline-none focus:border-emerald-400 ${
                                isAbnormal
                                  ? 'border-red-500 font-black'
                                  : 'border-slate-600 font-normal'
                              }`}
                            />
                          </div>
                          <div className="sm:col-span-2 text-xs font-black">
                            {isAbnormal && (
                              <span className="px-2 py-0.5 rounded bg-red-950 border border-red-500 text-red-200 font-black">
                                {flag === 'POS' || flag === 'CRIT_H'
                                  ? 'H'
                                  : flag === 'CRIT_L'
                                  ? 'L'
                                  : flag}
                              </span>
                            )}
                          </div>
                          <div className="sm:col-span-3 text-[11px] text-slate-400">
                            {param.unit} • {param.referenceText}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveResultPatient(null)}
                  className="btn-radiant-danger px-4 py-2 rounded-xl text-xs font-bold text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveResults}
                  style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                  className="px-6 py-2 rounded-xl text-xs font-bold text-white"
                >
                  Save Results
                </button>
              </div>
            </div>
          </div>
        )}

        {showAddPanelModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-blue-700 rounded-2xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-lg font-bold text-white">
                  Add Panel / Edit Price &amp; Blood Packages
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteParamIdx(null);
                    setConfirmDeletePanel(false);
                    setShowAddPanelModal(false);
                  }}
                  className="btn-radiant-danger px-3 py-1 rounded-lg text-xs font-bold text-white"
                >
                  ✕
                </button>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="text-xs font-bold text-blue-300 uppercase">
                  Edit Existing Test / Panel (Name, Price, Parameters &amp; Ref Ranges)
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={editPriceTestId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setEditPriceTestId(nextId);
                      setConfirmDeleteParamIdx(null);
                      setConfirmDeletePanel(false);
                      const found = catalogTests.find((x) => x.id === nextId);
                      setEditPriceValue(found ? String(found.price) : '');
                      setEditPanelNameInput(found ? found.name : '');
                      setEditPanelParamsDraft(
                        found ? found.parameters.map((p) => ({ ...p })) : []
                      );
                    }}
                    className={INPUT_FIELD_CLASS}
                  >
                    <option value="">-- Select Test / Panel to Edit --</option>
                    {catalogTests.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (Current: ₹{t.price})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={editPriceValue}
                    onChange={(e) => setEditPriceValue(e.target.value)}
                    placeholder="New ₹"
                    className="w-28 rounded-lg bg-slate-900 border border-slate-600 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>

                {editPriceTestId && (
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <div>
                      <label className="block text-[11px] font-semibold text-blue-300 mb-1">
                        Panel / Test Name
                      </label>
                      <input
                        type="text"
                        value={editPanelNameInput}
                        onChange={(e) => setEditPanelNameInput(e.target.value)}
                        placeholder="Panel / Test Name"
                        className={INPUT_FIELD_CLASS}
                      />
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-bold text-slate-300">
                          Parameters &amp; Reference Ranges ({editPanelParamsDraft.length})
                        </div>
                        <button
                          type="button"
                          onClick={handleAddParameterToEditor}
                          style={GREEN_BLACK_RADIANT_STYLE}
                          className="px-3 py-1 rounded-lg text-[11px] font-extrabold text-white"
                        >
                          + Add Parameter
                        </button>
                      </div>

                      {editPanelParamsDraft.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-700 p-3 text-center text-xs text-slate-400">
                          No parameters in this panel. Click &ldquo;+ Add Parameter&rdquo; to add one.
                        </div>
                      ) : (
                        editPanelParamsDraft.map((param, idx) => {
                          const isConfirmingThisParam = confirmDeleteParamIdx === idx;
                          return (
                            <div
                              key={param.id || idx}
                              className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 bg-slate-900 border border-slate-700 rounded-lg p-2 items-center"
                            >
                              <input
                                type="text"
                                value={param.name}
                                onChange={(e) => {
                                  const next = [...editPanelParamsDraft];
                                  next[idx] = { ...next[idx], name: e.target.value };
                                  setEditPanelParamsDraft(next);
                                }}
                                placeholder="Parameter Name"
                                className="sm:col-span-3 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                              />
                              <input
                                type="text"
                                value={param.unit || ''}
                                onChange={(e) => {
                                  const next = [...editPanelParamsDraft];
                                  next[idx] = { ...next[idx], unit: e.target.value };
                                  setEditPanelParamsDraft(next);
                                }}
                                placeholder="Unit"
                                className="sm:col-span-2 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                              />
                              <input
                                type="text"
                                value={param.referenceText || ''}
                                onChange={(e) => {
                                  const next = [...editPanelParamsDraft];
                                  next[idx] = { ...next[idx], referenceText: e.target.value };
                                  setEditPanelParamsDraft(next);
                                }}
                                placeholder="Ref Range (e.g. 70 - 110)"
                                className="sm:col-span-3 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                              />
                              <div className="sm:col-span-2 flex gap-1">
                                <input
                                  type="number"
                                  step="any"
                                  value={param.maleMin ?? ''}
                                  onChange={(e) => {
                                    const v =
                                      e.target.value === '' ? undefined : Number(e.target.value);
                                    const next = [...editPanelParamsDraft];
                                    next[idx] = { ...next[idx], maleMin: v, femaleMin: v };
                                    setEditPanelParamsDraft(next);
                                  }}
                                  placeholder="Min"
                                  className="w-1/2 rounded bg-slate-950 border border-slate-700 px-1.5 py-1 text-[11px] text-white"
                                />
                                <input
                                  type="number"
                                  step="any"
                                  value={param.maleMax ?? ''}
                                  onChange={(e) => {
                                    const v =
                                      e.target.value === '' ? undefined : Number(e.target.value);
                                    const next = [...editPanelParamsDraft];
                                    next[idx] = { ...next[idx], maleMax: v, femaleMax: v };
                                    setEditPanelParamsDraft(next);
                                  }}
                                  placeholder="Max"
                                  className="w-1/2 rounded bg-slate-950 border border-slate-700 px-1.5 py-1 text-[11px] text-white"
                                />
                              </div>
                              <div className="sm:col-span-2 flex justify-end gap-1">
                                {isConfirmingThisParam ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveParameterFromEditor(idx)}
                                      style={RED_BLACK_RADIANT_BTN_STYLE}
                                      className="px-2 py-1 rounded text-[10px] font-extrabold text-white"
                                    >
                                      Confirm?
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteParamIdx(null)}
                                      className="px-1.5 py-1 rounded text-[10px] font-bold text-slate-300 bg-slate-800"
                                    >
                                      ✕
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteParamIdx(idx)}
                                    className="px-2 py-1 rounded bg-red-950/90 border border-red-500/70 text-[10px] font-bold text-red-200 hover:bg-red-900"
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleSaveCatalogPriceOverride}
                        style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                        className="px-5 py-2 rounded-lg text-xs font-extrabold text-white"
                      >
                        Save Panel Name, Price &amp; Reference Ranges
                      </button>

                      {confirmDeletePanel ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleDeleteSelectedPanel}
                            style={RED_BLACK_RADIANT_BTN_STYLE}
                            className="px-3.5 py-2 rounded-lg text-xs font-extrabold text-white"
                          >
                            Confirm Delete Panel?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePanel(false)}
                            className="px-2.5 py-2 rounded-lg text-xs font-bold text-slate-300 bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePanel(true)}
                          style={RED_BLACK_RADIANT_BTN_STYLE}
                          className="px-4 py-2 rounded-lg text-xs font-extrabold text-white"
                        >
                          Delete Panel
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <form
                onSubmit={handleCreateBloodPackage}
                className="bg-slate-950 border border-orange-700/60 rounded-xl p-4 space-y-3"
              >
                <div className="text-xs font-bold text-orange-300 uppercase">
                  Create Blood Check Package
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={newPkgName}
                    onChange={(e) => setNewPkgName(e.target.value)}
                    placeholder="Package Name *"
                    className={INPUT_FIELD_CLASS}
                  />
                  <input
                    type="number"
                    value={newPkgMrp}
                    onChange={(e) => setNewPkgMrp(e.target.value)}
                    placeholder="MRP ₹"
                    className={INPUT_FIELD_CLASS}
                  />
                  <input
                    type="number"
                    required
                    value={newPkgOfferPrice}
                    onChange={(e) => setNewPkgOfferPrice(e.target.value)}
                    placeholder="Offer Price ₹ *"
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={newPkgTestCodesInput}
                    onChange={(e) => setNewPkgTestCodesInput(e.target.value)}
                    placeholder="Test Codes (e.g. CBC, FBS, LFT, KFT, TSH)"
                    className={INPUT_FIELD_CLASS}
                  />
                  <input
                    type="text"
                    value={newPkgDesc}
                    onChange={(e) => setNewPkgDesc(e.target.value)}
                    placeholder="Package Highlights / Description"
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
                <button
                  type="submit"
                  style={ORANGE_BLACK_RADIANT_STYLE}
                  className="px-5 py-2 rounded-xl text-xs font-extrabold text-white transition-transform hover:scale-[1.02]"
                >
                  + Create Blood Package
                </button>
              </form>

              <form
                onSubmit={handleCreateCustomPanel}
                className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="text-xs font-bold text-blue-300 uppercase">
                  Create New Panel &amp; Parameters
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={newPanelName}
                    onChange={(e) => setNewPanelName(e.target.value)}
                    placeholder="Panel Name *"
                    className={INPUT_FIELD_CLASS}
                  />
                  <input
                    type="text"
                    value={newPanelCode}
                    onChange={(e) => setNewPanelCode(e.target.value)}
                    placeholder="Short Code (e.g. FEVER2)"
                    className={INPUT_FIELD_CLASS}
                  />
                  <input
                    type="number"
                    required
                    value={newPanelPrice}
                    onChange={(e) => setNewPanelPrice(e.target.value)}
                    placeholder="Price ₹ *"
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    value={newPanelDept}
                    onChange={(e) => setNewPanelDept(e.target.value)}
                    className={INPUT_FIELD_CLASS}
                  >
                    {DEPARTMENTS.filter((d) => !['All', 'Popular', 'Packages'].includes(d)).map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      )
                    )}
                  </select>
                  <input
                    type="text"
                    value={newPanelSample}
                    onChange={(e) => setNewPanelSample(e.target.value)}
                    placeholder="Sample Type (Serum / EDTA / Urine)"
                    className={INPUT_FIELD_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Parameters (One per line: Name | Unit | Ref Text | Min | Max)
                  </label>
                  <textarea
                    rows={4}
                    value={newPanelParams}
                    onChange={(e) => setNewPanelParams(e.target.value)}
                    className="w-full rounded-lg bg-slate-900 border border-slate-600 p-2.5 text-xs font-mono text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <button
                  type="submit"
                  style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white"
                >
                  + Save New Panel to Catalog
                </button>
              </form>
            </div>
          </div>
        )}

        {cancellingPatient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <form
              onSubmit={handleConfirmCancelBill}
              className="bg-slate-900 border border-red-700 rounded-2xl p-6 max-w-md w-full space-y-4"
            >
              <h3 className="text-lg font-bold text-white">
                Delete Patient / Bill &amp; Log Reason — {cancellingPatient.reg_no}
              </h3>
              <p className="text-xs text-slate-400">
                Patient: {cancellingPatient.patient_name} • Amount: ₹{cancellingPatient.net_payable}
              </p>
              <textarea
                rows={3}
                required
                value={cancelReasonInput}
                onChange={(e) => setCancelReasonInput(e.target.value)}
                placeholder="Enter reason for deleting/cancelling patient record..."
                className="w-full rounded-lg bg-slate-950 border border-slate-600 p-2.5 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancellingPatient(null)}
                  style={GREEN_BLACK_RADIANT_STYLE}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white"
                >
                  Back
                </button>
                <button
                  type="submit"
                  style={RED_BLACK_RADIANT_BTN_STYLE}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white"
                >
                  Confirm Delete &amp; Save Reason
                </button>
              </div>
            </form>
          </div>
        )}

        {whatsappSharePatient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="bg-slate-900 border border-emerald-500/70 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="text-base font-extrabold text-white">
                  Share Report on WhatsApp — {whatsappSharePatient.reg_no}
                </h3>
                <button
                  type="button"
                  onClick={() => setWhatsappSharePatient(null)}
                  className="btn-radiant-danger px-2.5 py-1 rounded text-xs font-bold text-white"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-slate-300">
                Patient:{' '}
                <strong>
                  {whatsappSharePatient.title} {whatsappSharePatient.patient_name}
                </strong>
              </p>

              <div className="grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = whatsappSharePatient;
                    setWhatsappSharePatient(null);
                    void openWhatsAppLinkShare(target);
                  }}
                  style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-extrabold text-white text-left"
                >
                  1. Send Link via WhatsApp (View / Download Page)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = whatsappSharePatient;
                    setWhatsappSharePatient(null);
                    sendWhatsAppPdfFile(target);
                  }}
                  style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-extrabold text-white text-left"
                >
                  2. Send PDF File (Download PDF + Share Sheet)
                </button>
              </div>
            </div>
          </div>
        )}

        {showRechargeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
            <form
              onSubmit={handleSubmitUtrRecharge}
              className="bg-slate-900 border border-blue-700 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="text-lg font-bold text-white">
                  Recharge / Credits — {platformConfig.merchant_name}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRechargeModal(false)}
                  className="btn-radiant-danger px-2.5 py-1 rounded text-xs font-bold text-white"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setRechargeTier('credits')}
                  style={
                    rechargeTier === 'credits'
                      ? ORANGE_PACKAGE_PILL_STYLE
                      : GREEN_BLACK_RADIANT_STYLE
                  }
                  className="p-2 rounded-xl text-xs font-extrabold text-white"
                >
                  +{platformConfig.credit_pack_entries} Credits (₹{platformConfig.credit_pack_price})
                </button>
                <button
                  type="button"
                  onClick={() => setRechargeTier('starter')}
                  style={
                    rechargeTier === 'starter'
                      ? GREEN_BLACK_RADIANT_ACTIVE_STYLE
                      : GREEN_BLACK_RADIANT_STYLE
                  }
                  className="p-2 rounded-xl text-xs font-extrabold text-white"
                >
                  Simple ({baseMonthlyAllowance}/mo)
                </button>
                <button
                  type="button"
                  onClick={() => setRechargeTier('pro')}
                  style={
                    rechargeTier === 'pro'
                      ? ORANGE_PACKAGE_PILL_STYLE
                      : GREEN_BLACK_RADIANT_STYLE
                  }
                  className="p-2 rounded-xl text-xs font-extrabold text-white"
                >
                  Pro Lab (Unlimited + B2B)
                </button>
              </div>

              {rechargeTier !== 'credits' && (
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      [30, `Monthly (30d) — ₹${getRechargePrice(rechargeTier, 30)}`],
                      [90, `Quarterly (90d) — ₹${getRechargePrice(rechargeTier, 90)}`],
                      [180, `6 Months (180d) — ₹${getRechargePrice(rechargeTier, 180)}`],
                      [365, `1 Year (365d) — ₹${getRechargePrice(rechargeTier, 365)}`],
                    ] as Array<[30 | 90 | 180 | 365, string]>
                  ).map(([days, label]) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setSelectedPackDays(days)}
                      style={
                        selectedPackDays === days
                          ? GREEN_BLACK_RADIANT_ACTIVE_STYLE
                          : GREEN_BLACK_RADIANT_STYLE
                      }
                      className="p-2.5 rounded-xl text-xs font-bold text-white text-left"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col items-center text-center">
                <div className="text-xs font-bold text-blue-300 mb-2">
                  Scan &amp; Pay ₹{rechargeAmountForSelected}
                </div>
                <div className="bg-white p-2.5 rounded-xl">
                  <img
                    src={
                      platformConfig.qr_image_url && platformConfig.qr_image_url.trim().length > 0
                        ? platformConfig.qr_image_url.trim()
                        : `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                            `upi://pay?pa=${platformConfig.upi_id}&pn=${encodeURIComponent(
                              platformConfig.merchant_name
                            )}&cu=INR`
                          )}`
                    }
                    alt="Master UPI QR"
                    className="w-40 h-40 object-contain"
                  />
                </div>
                <div className="mt-2 text-sm font-bold text-white">
                  UPI ID: {platformConfig.upi_id}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-blue-300 mb-1">
                  Enter 12-Digit PhonePe / UPI UTR Ref No. *
                </label>
                <input
                  type="text"
                  required
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value)}
                  placeholder="Enter UTR / Transaction Reference Number"
                  className={INPUT_FIELD_CLASS}
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={submittingUtr}
                  style={GREEN_BLACK_RADIANT_ACTIVE_STYLE}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white"
                >
                  {submittingUtr ? 'Submitting...' : 'Submit UTR Payment'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}