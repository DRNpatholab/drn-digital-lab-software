'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { evaluateParameterFlag, TestParameter } from '@/lib/testCatalog';
import {
  generateA4Report,
  LabBrandingConfig,
  PatientLabRecord,
} from '@/lib/labPrintHelpers';
import {
  dispatchAccountOtp,
  maskContactTarget,
  verifyAccountOtp,
} from '@/lib/LabPlanGuard';

let cachedB2BSupabase: SupabaseClient | null = null;

function getB2BSupabase(): SupabaseClient {
  if (cachedB2BSupabase) return cachedB2BSupabase;
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || 'https://placeholder.supabase.co';
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || 'placeholder-anon-key';
  cachedB2BSupabase = createClient(supabaseUrl, supabaseAnonKey);
  return cachedB2BSupabase;
}

function tenantKey(base: string, idOrUser?: string | null): string {
  const safe = String(idOrUser || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  return safe ? `${base}__${safe}` : base;
}

function evaluateB2BFlag(
  rawValue: string,
  param: TestParameter,
  gender?: string,
  age?: number
): string {
  const val = String(rawValue || '').trim();
  if (!val) return 'N';
  const lower = val.toLowerCase();

  if (
    /^(positive|pos|\+ve|reactive|detected|present|weakly positive|weak pos|equivocal|trace|[1-4]\+)$/i.test(
      lower
    )
  ) {
    return 'POS';
  }
  if (/^(negative|neg|-ve|non-?reactive|not detected|absent|nil|normal)$/i.test(lower)) {
    return 'N';
  }

  const titreMatch = lower.match(/^1\s*[:/]\s*(\d+)$/);
  if (titreMatch) {
    const denom = Number(titreMatch[1]);
    const refCutoffMatch = String(param.referenceText || '').toLowerCase().match(/1\s*[:/]\s*(\d+)/);
    const cutoff = refCutoffMatch ? Number(refCutoffMatch[1]) : 80;
    return denom >= cutoff ? 'POS' : 'N';
  }

  return evaluateParameterFlag(val, param, gender, age);
}

export interface B2BPartner {
  id: string;
  lab_id?: string | null;
  partner_name: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  gst_no?: string;
  b2b_username?: string;
  b2b_password?: string;
  discount_percent: number;
  balance_due: number;
  created_at?: string;
}

type B2BPortalTab = 'orders' | 'reports';

const BLUE_BLACK_RADIANT_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #050811 0%, #0f172a 45%, #1d4ed8 100%)',
  boxShadow: '0 0 12px rgba(29, 78, 216, 0.42)',
  border: '1px solid rgba(96, 165, 250, 0.45)',
};

const BLUE_BLACK_RADIANT_ACTIVE_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #090d16 0%, #172554 45%, #2563eb 100%)',
  boxShadow: '0 0 18px rgba(37, 99, 235, 0.78), 0 0 6px rgba(147, 197, 253, 0.55)',
  border: '1.5px solid #93c5fd',
};

const RED_BLACK_RADIANT_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #090608 0%, #7f1d1d 52%, #dc2626 100%)',
  boxShadow: '0 0 14px rgba(220, 38, 38, 0.55)',
  border: '1px solid rgba(248, 113, 113, 0.7)',
};

const ROYAL_BLUE_YELLOW_BTN_STYLE: React.CSSProperties = {
  background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 58%, #eab308 120%)',
  boxShadow: '0 0 12px rgba(37, 99, 235, 0.4), 0 0 6px rgba(234, 179, 8, 0.25)',
  border: '1px solid rgba(253, 224, 71, 0.6)',
};

function formatOtpBanner(infoText: string, code: string): string {
  if (process.env.NODE_ENV === 'development') {
    return `${infoText} (Dev OTP: ${code})`;
  }
  return infoText;
}

function getOrderStatusBadge(pt: PatientLabRecord): {
  label: string;
  className: string;
} {
  if (pt.results_entered || pt.sample_status === 'Report Ready') {
    return {
      label: 'Report dispatched',
      className: 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200',
    };
  }
  if (pt.sample_status === 'In Processing') {
    return {
      label: 'Printed',
      className: 'bg-blue-950/80 border-blue-500/60 text-blue-200',
    };
  }
  return {
    label: 'Prescribed',
    className: 'bg-amber-950/80 border-amber-500/60 text-amber-200',
  };
}

export default function B2BPartnerManagementPage() {
  const router = useRouter();

  const [partners, setPartners] = useState<B2BPartner[]>([]);
  const [allPatientsSnapshot, setAllPatientsSnapshot] = useState<PatientLabRecord[]>([]);
  const [labId, setLabId] = useState<string | null>(null);
  const [isLabAuthenticated, setIsLabAuthenticated] = useState(true);
  const [loggedInB2BPartner, setLoggedInB2BPartner] = useState<B2BPartner | null>(null);
  const [pendingDeletePartner, setPendingDeletePartner] = useState<B2BPartner | null>(null);

  const [portalTab, setPortalTab] = useState<B2BPortalTab>('orders');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [detailPatient, setDetailPatient] = useState<PatientLabRecord | null>(null);
  const [openPrintMenuId, setOpenPrintMenuId] = useState<string | null>(null);
  const [selectedReportIds, setSelectedReportIds] = useState<string[]>([]);

  const [portalSearchInputs, setPortalSearchInputs] = useState({
    patientName: '',
    patientNo: '',
    ipOpNo: '',
    mobileNo: '',
    labOrTest: '',
  });
  const [appliedPortalSearch, setAppliedPortalSearch] = useState({
    patientName: '',
    patientNo: '',
    ipOpNo: '',
    mobileNo: '',
    labOrTest: '',
  });

  const [labBranding, setLabBranding] = useState<LabBrandingConfig>({
    lab_name: '',
    print_lab_name: '',
    address: '',
    phone: '',
    email: '',
    logo_url: '',
    tech_name: '',
    tech_signature_url: '',
    pathologist_name: '',
    pathologist_signature_url: '',
    microbiologist_name: '',
    microbiologist_signature_url: '',
    biochemist_name: '',
    biochemist_signature_url: '',
  });

  const [b2bPayAmount, setB2bPayAmount] = useState('');
  const [b2bPayMessage, setB2bPayMessage] = useState<string | null>(null);

  const [b2bChgChannel, setB2bChgChannel] = useState<'mobile' | 'email'>('mobile');
  const [b2bChgOtpSent, setB2bChgOtpSent] = useState(false);
  const [b2bChgOtpInput, setB2bChgOtpInput] = useState('');
  const [b2bChgOtpVerified, setB2bChgOtpVerified] = useState(false);
  const [b2bNewPass, setB2bNewPass] = useState('');
  const [b2bPassStatus, setB2bPassStatus] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [partnerName, setPartnerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstNo, setGstNo] = useState('');
  const [b2bUsername, setB2bUsername] = useState('');
  const [b2bPassword, setB2bPassword] = useState('');
  const [discountPercent, setDiscountPercent] = useState('15');

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [b2bForgotOpen, setB2bForgotOpen] = useState(false);
  const [b2bForgotUser, setB2bForgotUser] = useState('');
  const [b2bForgotTarget, setB2bForgotTarget] = useState<B2BPartner | null>(null);
  const [b2bForgotChannel, setB2bForgotChannel] = useState<'mobile' | 'email'>('mobile');
  const [b2bForgotOtpSent, setB2bForgotOtpSent] = useState(false);
  const [b2bForgotOtpCode, setB2bForgotOtpCode] = useState('');
  const [b2bForgotVerified, setB2bForgotVerified] = useState(false);
  const [b2bResetPassword, setB2bResetPassword] = useState('');
  const [b2bForgotMsg, setB2bForgotMsg] = useState('');

  const [settlingPartner, setSettlingPartner] = useState<B2BPartner | null>(null);
  const [settleAmount, setSettleAmount] = useState('');

  function resolveScopeId(explicitLabId?: string | null): string | null {
    if (explicitLabId) return String(explicitLabId);
    if (labId) return String(labId);
    if (typeof window === 'undefined') return null;
    try {
      const activeLocalLab = JSON.parse(localStorage.getItem('drn_active_lab') || 'null');
      if (activeLocalLab?.id) return String(activeLocalLab.id);
      if (activeLocalLab?.username) return String(activeLocalLab.username).toLowerCase();
      const activePartner = JSON.parse(sessionStorage.getItem('drn_active_b2b_partner') || 'null');
      if (activePartner?.lab_id) return String(activePartner.lab_id);
    } catch {
      // Ignore
    }
    return null;
  }

  function readScopedJson<T>(baseKey: string, scope: string | null): T | null {
    if (typeof window === 'undefined') return null;
    try {
      const scoped = scope ? localStorage.getItem(tenantKey(baseKey, scope)) : null;
      if (scoped) return JSON.parse(scoped) as T;
      const legacy = localStorage.getItem(baseKey);
      return legacy ? (JSON.parse(legacy) as T) : null;
    } catch {
      return null;
    }
  }

  function refreshLocalSnapshots(explicitLabId?: string | null) {
    if (typeof window === 'undefined') return;
    const scope = resolveScopeId(explicitLabId);
    const cachedPartners = readScopedJson<B2BPartner[]>('drn_b2b_partners', scope);
    if (cachedPartners) setPartners(cachedPartners);

    const rawPatients = readScopedJson<PatientLabRecord[]>('drn_lab_patients_v1', scope);
    if (rawPatients) setAllPatientsSnapshot(rawPatients);

    const cachedBranding = readScopedJson<Partial<LabBrandingConfig>>(
      'drn_lab_branding_v1',
      scope
    );
    if (cachedBranding) {
      setLabBranding((prev) => ({ ...prev, ...cachedBranding }));
    }
  }

  useEffect(() => {
    void initB2BPage();
    const onStorage = () => refreshLocalSnapshots();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const supabase = getB2BSupabase();
    const scope = resolveScopeId(labId);

    const channel = supabase
      .channel(`b2b-portal-live-${labId || 'global'}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'b2b_partners' },
        (payload: any) => {
          const row = payload.new || payload.old;
          if (!row) return;
          if (labId && row.lab_id && String(row.lab_id) !== String(labId)) return;

          setPartners((prev) => {
            let next: B2BPartner[];
            if (payload.eventType === 'DELETE') {
              next = prev.filter((p) => p.id !== String(payload.old?.id || ''));
            } else {
              const incoming = payload.new as B2BPartner;
              const existing = prev.find((p) => p.id === incoming.id);
              const mergedRow: B2BPartner = {
                ...incoming,
                b2b_username: incoming.b2b_username || existing?.b2b_username || '',
                b2b_password: incoming.b2b_password || existing?.b2b_password || '',
              };
              const without = prev.filter((p) => p.id !== incoming.id);
              next = [mergedRow, ...without];
            }
            localStorage.setItem(tenantKey('drn_b2b_partners', scope), JSON.stringify(next));
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lab_patients' },
        (payload: any) => {
          const row = payload.new || payload.old;
          if (!row) return;
          if (labId && row.lab_id && String(row.lab_id) !== String(labId)) return;

          setAllPatientsSnapshot((prev) => {
            let next: PatientLabRecord[];
            if (payload.eventType === 'DELETE') {
              next = prev.filter((p) => p.id !== String(payload.old?.id || ''));
            } else if (row?.payload && typeof row.payload === 'object') {
              const incoming: PatientLabRecord = {
                ...(row.payload as PatientLabRecord),
                is_cancelled: Boolean(row.is_cancelled ?? row.payload.is_cancelled),
              };
              const map = new Map<string, PatientLabRecord>();
              for (const item of prev) map.set(String(item.id || item.reg_no), item);
              map.set(String(incoming.id || incoming.reg_no), incoming);
              next = Array.from(map.values()).sort((a, b) =>
                String(b.created_at || b.visit_date || '').localeCompare(
                  String(a.created_at || a.visit_date || '')
                )
              );
            } else {
              return prev;
            }
            localStorage.setItem(tenantKey('drn_lab_patients_v1', scope), JSON.stringify(next));
            return next;
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [labId]);

  function loadCachedPartners(explicitLabId?: string | null): B2BPartner[] {
    const scope = resolveScopeId(explicitLabId);
    return readScopedJson<B2BPartner[]>('drn_b2b_partners', scope) || [];
  }

  async function savePartnersCache(list: B2BPartner[], explicitLabId?: string | null) {
    setPartners(list);
    const scope = resolveScopeId(explicitLabId);
    if (typeof window !== 'undefined') {
      localStorage.setItem(tenantKey('drn_b2b_partners', scope), JSON.stringify(list));
    }

    if (loggedInB2BPartner) {
      const refreshedSelf = list.find(
        (item) =>
          item.id === loggedInB2BPartner.id ||
          item.partner_name.toLowerCase() === loggedInB2BPartner.partner_name.toLowerCase()
      );
      if (refreshedSelf) {
        setLoggedInB2BPartner(refreshedSelf);
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('drn_active_b2b_partner', JSON.stringify(refreshedSelf));
        }
      }
    }
  }

  async function initB2BPage() {
    setLoading(true);
    const supabase = getB2BSupabase();
    try {
      let activeSession: B2BPartner | null = null;
      let cameFromLab = false;
      let userId: string | null = null;

      if (typeof window !== 'undefined') {
        const savedSession = sessionStorage.getItem('drn_active_b2b_partner');
        if (savedSession) {
          activeSession = JSON.parse(savedSession);
          setLoggedInB2BPartner(activeSession);
          if (activeSession?.lab_id) userId = String(activeSession.lab_id);
        }

        const ref = document.referrer || '';
        const params = new URLSearchParams(window.location.search);
        const isExplicitPartnerLogin = params.get('mode') === 'partner';
        const hasLabFlag =
          params.get('from') === 'lab' ||
          sessionStorage.getItem('drn_lab_session_active') === '1';

        if (!activeSession && !isExplicitPartnerLogin && (ref.includes('/lab') || hasLabFlag)) {
          cameFromLab = true;
          sessionStorage.setItem('drn_lab_session_active', '1');
        }
      }

      try {
        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user?.id) userId = authData.user.id;
      } catch {
        // Ignore
      }

      if (!userId && typeof window !== 'undefined') {
        try {
          const activeLocalLab = JSON.parse(localStorage.getItem('drn_active_lab') || 'null');
          if (activeLocalLab?.id) userId = String(activeLocalLab.id);
        } catch {
          // Ignore
        }
      }

      setLabId(userId);
      setIsLabAuthenticated(Boolean(userId) || cameFromLab);

      refreshLocalSnapshots(userId);
      const cachedList = loadCachedPartners(userId);
      if (cachedList.length > 0) setPartners(cachedList);

      if (userId && !String(userId).startsWith('LAB-')) {
        const { data: labsTableData } = await supabase
          .from('labs')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        const { data: profileTableData } = await supabase
          .from('lab_profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        const combined = { ...(profileTableData || {}), ...(labsTableData || {}) };
        if (combined && (combined.lab_name || combined.id)) {
          setLabBranding((prev) => ({
            ...prev,
            lab_name: combined.lab_name || prev.lab_name,
            print_lab_name: combined.print_lab_name || combined.lab_name || prev.print_lab_name,
            address: combined.address || prev.address,
            phone: combined.phone || prev.phone,
            email: combined.email || prev.email,
            logo_url: combined.logo_url || prev.logo_url,
            tech_name: combined.tech_name || prev.tech_name,
            tech_signature_url: combined.tech_signature_url || prev.tech_signature_url,
            pathologist_name: combined.pathologist_name || prev.pathologist_name,
            pathologist_signature_url:
              combined.pathologist_signature_url || prev.pathologist_signature_url,
            microbiologist_name: combined.microbiologist_name || prev.microbiologist_name,
            microbiologist_signature_url:
              combined.microbiologist_signature_url || prev.microbiologist_signature_url,
            biochemist_name: combined.biochemist_name || prev.biochemist_name,
            biochemist_signature_url:
              combined.biochemist_signature_url || prev.biochemist_signature_url,
          }));
        }
      }

      let query = supabase
        .from('b2b_partners')
        .select('*')
        .order('created_at', { ascending: false });

      if (userId && !String(userId).startsWith('LAB-')) {
        query = query.eq('lab_id', userId);
      }

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        const merged = data.map((dbRow: B2BPartner) => {
          const localMatch = cachedList.find(
            (c) => c.id === dbRow.id || c.partner_name === dbRow.partner_name
          );
          return {
            ...dbRow,
            b2b_username: dbRow.b2b_username || localMatch?.b2b_username || '',
            b2b_password: dbRow.b2b_password || localMatch?.b2b_password || '',
          };
        });
        await savePartnersCache(merged, userId);

        if (activeSession) {
          const syncedSession = merged.find(
            (m) =>
              m.id === activeSession!.id ||
              m.partner_name.toLowerCase() === activeSession!.partner_name.toLowerCase()
          );
          if (syncedSession) {
            setLoggedInB2BPartner(syncedSession);
            if (typeof window !== 'undefined') {
              sessionStorage.setItem('drn_active_b2b_partner', JSON.stringify(syncedSession));
            }
          }
        }
      }
    } catch {
      // Keep cached partners
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterB2BPartner(e: React.FormEvent) {
    e.preventDefault();
    if (!partnerName.trim()) {
      setStatusMsg({ type: 'err', text: 'Partner Lab / Clinic Name is required.' });
      return;
    }

    const cleanUsername = b2bUsername.trim();
    const cleanPassword = b2bPassword.trim();

    if (!cleanUsername || !cleanPassword) {
      setStatusMsg({
        type: 'err',
        text: 'Please set both a B2B Login Username and B2B Login Password.',
      });
      return;
    }

    setSaving(true);
    setStatusMsg(null);
    const supabase = getB2BSupabase();
    const effectiveLabId = resolveScopeId(labId);

    const basePayload: Omit<B2BPartner, 'id'> = {
      lab_id: effectiveLabId,
      partner_name: partnerName.trim(),
      contact_person: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      gst_no: gstNo.trim(),
      b2b_username: cleanUsername,
      b2b_password: cleanPassword,
      discount_percent: Number(discountPercent) || 0,
      balance_due: 0,
      created_at: new Date().toISOString(),
    };

    try {
      const dbInsertPayload: Record<string, any> = {
        lab_id: effectiveLabId && !String(effectiveLabId).startsWith('LAB-') ? effectiveLabId : null,
        partner_name: basePayload.partner_name,
        contact_person: basePayload.contact_person,
        phone: basePayload.phone,
        email: basePayload.email,
        address: basePayload.address,
        gst_no: basePayload.gst_no,
        discount_percent: basePayload.discount_percent,
        balance_due: 0,
      };
      if (cleanUsername) dbInsertPayload.b2b_username = cleanUsername;
      if (cleanPassword) dbInsertPayload.b2b_password = cleanPassword;

      const { data, error } = await supabase
        .from('b2b_partners')
        .insert([dbInsertPayload])
        .select()
        .single();

      const createdRecord: B2BPartner = {
        ...(data || { id: `local-${Date.now()}` }),
        ...basePayload,
      };

      const updated = [createdRecord, ...partners];
      await savePartnersCache(updated, effectiveLabId);

      setStatusMsg({
        type: 'ok',
        text: error
          ? `B2B Partner "${basePayload.partner_name}" saved with login credentials!`
          : `B2B Partner "${basePayload.partner_name}" registered successfully! Username: ${cleanUsername}`,
      });

      setPartnerName('');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setAddress('');
      setGstNo('');
      setB2bUsername('');
      setB2bPassword('');
      setDiscountPercent('15');
    } catch (err: any) {
      const fallbackItem: B2BPartner = {
        id: `local-${Date.now()}`,
        ...basePayload,
      };
      const updated = [fallbackItem, ...partners];
      await savePartnersCache(updated, effectiveLabId);
      setStatusMsg({
        type: 'ok',
        text: `B2B Partner "${basePayload.partner_name}" saved (${err?.message || 'local sync'}).`,
      });
      setPartnerName('');
      setContactPerson('');
      setPhone('');
      setEmail('');
      setAddress('');
      setGstNo('');
      setB2bUsername('');
      setB2bPassword('');
    } finally {
      setSaving(false);
    }
  }

  function handleB2BPartnerLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    refreshLocalSnapshots();
    const u = loginUsername.trim().toLowerCase();
    const p = loginPassword.trim();

    const allKnown = partners.length > 0 ? partners : loadCachedPartners();
    const matched = allKnown.find(
      (item) =>
        (item.b2b_username || '').trim().toLowerCase() === u &&
        (item.b2b_password || '').trim() === p &&
        u.length > 0 &&
        p.length > 0
    );

    if (!matched) {
      setLoginError('Invalid B2B Username or Password. Please check credentials set by your Lab.');
      return;
    }

    setLoggedInB2BPartner(matched);
    setB2bPayAmount(String(matched.balance_due || ''));
    setB2bPayMessage(null);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('drn_active_b2b_partner', JSON.stringify(matched));
    }
  }

  function handleFindB2BForgot(e: React.FormEvent) {
    e.preventDefault();
    setB2bForgotMsg('');
    const q = b2bForgotUser.trim().toLowerCase();
    const allKnown = partners.length > 0 ? partners : loadCachedPartners();
    const found = allKnown.find(
      (item) =>
        (item.b2b_username || '').trim().toLowerCase() === q ||
        (item.email || '').trim().toLowerCase() === q
    );
    if (!found) {
      setB2bForgotMsg('No B2B partner found with that username or Gmail.');
      return;
    }
    if (!found.phone && !found.email) {
      setB2bForgotMsg('No registered mobile or Gmail found on this B2B account.');
      return;
    }
    setB2bForgotTarget(found);
    setB2bForgotChannel(found.phone ? 'mobile' : 'email');
    setB2bForgotOtpSent(false);
    setB2bForgotVerified(false);
  }

  async function handleSendB2BForgotOtp(channel: 'mobile' | 'email') {
    if (!b2bForgotTarget) return;
    setB2bForgotChannel(channel);
    const dest = channel === 'mobile' ? b2bForgotTarget.phone || '' : b2bForgotTarget.email || '';
    if (!dest) {
      setB2bForgotMsg(`No registered ${channel === 'mobile' ? 'mobile number' : 'Gmail'} found.`);
      return;
    }
    const key = `b2b:${(b2bForgotTarget.b2b_username || b2bForgotTarget.id).toLowerCase()}`;
    const sent = await dispatchAccountOtp({
      accountKey: key,
      channel,
      destination: dest,
      purpose: 'B2B_FORGOT_PASSWORD',
    });
    setB2bForgotOtpSent(true);
    setB2bForgotMsg(formatOtpBanner(sent.infoText, sent.code));
  }

  function handleVerifyB2BForgotOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!b2bForgotTarget) return;
    const key = `b2b:${(b2bForgotTarget.b2b_username || b2bForgotTarget.id).toLowerCase()}`;
    if (!verifyAccountOtp(key, b2bForgotOtpCode)) {
      setB2bForgotMsg('Invalid or expired OTP.');
      return;
    }
    setB2bForgotVerified(true);
    setB2bForgotMsg('OTP verified! Enter your new password below.');
  }

  async function handleSaveB2BResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!b2bForgotTarget || !b2bForgotVerified || b2bResetPassword.trim().length < 4) return;
    const supabase = getB2BSupabase();
    const nextPass = b2bResetPassword.trim();
    const baseList = partners.length > 0 ? partners : loadCachedPartners();
    const updated = baseList.map((item) =>
      item.id === b2bForgotTarget.id ? { ...item, b2b_password: nextPass } : item
    );
    await savePartnersCache(updated, b2bForgotTarget.lab_id);
    if (!b2bForgotTarget.id.startsWith('local-')) {
      try {
        await supabase
          .from('b2b_partners')
          .update({ b2b_password: nextPass })
          .eq('id', b2bForgotTarget.id);
      } catch {
        // Keep local update
      }
    }
    setB2bForgotOpen(false);
    setB2bForgotTarget(null);
    setB2bResetPassword('');
    setLoginUsername(b2bForgotTarget.b2b_username || '');
    setLoginPassword('');
    setLoginError('');
  }

  async function handleSendB2BPortalOtp(channel: 'mobile' | 'email') {
    if (!loggedInB2BPartner) return;
    setB2bChgChannel(channel);
    const dest =
      channel === 'mobile' ? loggedInB2BPartner.phone || '' : loggedInB2BPartner.email || '';
    if (!dest) {
      setB2bPassStatus(
        `No registered ${channel === 'mobile' ? 'mobile number' : 'Gmail'} on this B2B account.`
      );
      return;
    }
    const key = `b2b_chg:${(loggedInB2BPartner.b2b_username || loggedInB2BPartner.id).toLowerCase()}`;
    const sent = await dispatchAccountOtp({
      accountKey: key,
      channel,
      destination: dest,
      purpose: 'B2B_CHANGE_PASSWORD',
    });
    setB2bChgOtpSent(true);
    setB2bPassStatus(formatOtpBanner(sent.infoText, sent.code));
  }

  function handleVerifyB2BPortalOtp() {
    if (!loggedInB2BPartner) return;
    const key = `b2b_chg:${(loggedInB2BPartner.b2b_username || loggedInB2BPartner.id).toLowerCase()}`;
    if (!verifyAccountOtp(key, b2bChgOtpInput)) {
      setB2bPassStatus('Invalid or expired OTP.');
      return;
    }
    setB2bChgOtpVerified(true);
    setB2bPassStatus('OTP verified! Enter your new password and click Update Password.');
  }

  async function handleUpdateB2BPortalPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedInB2BPartner) return;
    if (!b2bChgOtpVerified) {
      setB2bPassStatus('Verify OTP via registered mobile or Gmail first.');
      return;
    }
    if (b2bNewPass.trim().length < 4) {
      setB2bPassStatus('Password must be at least 4 characters.');
      return;
    }
    const supabase = getB2BSupabase();
    const nextPass = b2bNewPass.trim();
    const baseList = partners.length > 0 ? partners : loadCachedPartners();
    const updatedList = baseList.map((item) =>
      item.id === loggedInB2BPartner.id ? { ...item, b2b_password: nextPass } : item
    );
    await savePartnersCache(updatedList, loggedInB2BPartner.lab_id);
    if (!loggedInB2BPartner.id.startsWith('local-')) {
      try {
        await supabase
          .from('b2b_partners')
          .update({ b2b_password: nextPass })
          .eq('id', loggedInB2BPartner.id);
      } catch {
        // Keep local update
      }
    }
    setB2bNewPass('');
    setB2bChgOtpInput('');
    setB2bChgOtpSent(false);
    setB2bChgOtpVerified(false);
    setB2bPassStatus('B2B password updated successfully!');
  }

  async function handleLogoutEverywhere() {
    const supabase = getB2BSupabase();
    await supabase.auth.signOut();
    setIsLabAuthenticated(false);
    setLoggedInB2BPartner(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('drn_active_lab');
      sessionStorage.removeItem('drn_active_b2b_partner');
      sessionStorage.removeItem('drn_lab_session_active');
      document.cookie = 'drn_role=; path=/; max-age=0';
    }
    router.replace('/');
  }

  function handleB2BLogoutToPartnerLogin() {
    setUserMenuOpen(false);
    setShowProfilePanel(false);
    setLoggedInB2BPartner(null);
    setLoginUsername('');
    setLoginPassword('');
    setLoginError('');
    setB2bPayMessage(null);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('drn_active_b2b_partner');
      sessionStorage.removeItem('drn_lab_session_active');
    }
    router.replace('/');
  }

  async function handleB2BPartnerPayDue(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedInB2BPartner) return;
    const payVal = Number(b2bPayAmount);
    if (!payVal || payVal <= 0) {
      setB2bPayMessage('Enter a valid payment amount greater than 0.');
      return;
    }

    const supabase = getB2BSupabase();
    const baseList = partners.length > 0 ? partners : loadCachedPartners();
    const latestMatch = baseList.find(
      (item) =>
        item.id === loggedInB2BPartner.id ||
        item.partner_name.toLowerCase() === loggedInB2BPartner.partner_name.toLowerCase()
    );
    const currentDue = Number((latestMatch ?? loggedInB2BPartner).balance_due || 0);
    const nextDue = Math.max(0, currentDue - payVal);

    if (!loggedInB2BPartner.id.startsWith('local-')) {
      try {
        await supabase
          .from('b2b_partners')
          .update({ balance_due: nextDue })
          .eq('id', loggedInB2BPartner.id);
      } catch {
        // Keep local sync
      }
    }

    const updatedList = baseList.map((item) =>
      item.id === loggedInB2BPartner.id ||
      item.partner_name.toLowerCase() === loggedInB2BPartner.partner_name.toLowerCase()
        ? { ...item, balance_due: nextDue }
        : item
    );
    await savePartnersCache(updatedList, loggedInB2BPartner.lab_id);
    setB2bPayAmount(nextDue > 0 ? String(nextDue) : '');
    setB2bPayMessage(
      `Recorded ₹${payVal.toFixed(2)} payment. Updated Balance Due: ₹${nextDue.toFixed(2)}`
    );
  }

  async function handleRecordSettlement(e: React.FormEvent) {
    e.preventDefault();
    if (!settlingPartner) return;
    const paid = Number(settleAmount);
    if (!paid || paid <= 0) {
      setStatusMsg({ type: 'err', text: 'Enter a valid settlement amount greater than 0.' });
      return;
    }

    setSaving(true);
    setStatusMsg(null);
    const supabase = getB2BSupabase();
    const updatedBalance = Math.max(0, Number(settlingPartner.balance_due || 0) - paid);

    try {
      if (!settlingPartner.id.startsWith('local-')) {
        await supabase
          .from('b2b_partners')
          .update({ balance_due: updatedBalance })
          .eq('id', settlingPartner.id);
      }

      const updatedList = partners.map((p) =>
        p.id === settlingPartner.id ? { ...p, balance_due: updatedBalance } : p
      );
      await savePartnersCache(updatedList, settlingPartner.lab_id);

      setStatusMsg({
        type: 'ok',
        text: `Recorded ₹${paid.toFixed(2)} payment from ${settlingPartner.partner_name}. Remaining balance: ₹${updatedBalance.toFixed(2)}`,
      });
      setSettlingPartner(null);
      setSettleAmount('');
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Failed to settle balance' });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeletePartner() {
    if (!pendingDeletePartner) return;
    const partner = pendingDeletePartner;
    setPendingDeletePartner(null);

    const supabase = getB2BSupabase();
    try {
      if (!partner.id.startsWith('local-')) {
        await supabase.from('b2b_partners').delete().eq('id', partner.id);
      }
      const updated = partners.filter((p) => p.id !== partner.id);
      await savePartnersCache(updated, partner.lab_id);
      setStatusMsg({ type: 'ok', text: `Removed ${partner.partner_name}.` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Could not remove partner' });
    }
  }

  const filteredPartners = partners.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.partner_name.toLowerCase().includes(q) ||
      (p.contact_person || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q) ||
      (p.address || '').toLowerCase().includes(q) ||
      (p.b2b_username || '').toLowerCase().includes(q)
    );
  });

  const totalPendingB2B = partners.reduce((sum, p) => sum + Number(p.balance_due || 0), 0);

  const partnerPatients: PatientLabRecord[] = useMemo(() => {
    if (!loggedInB2BPartner) return [];
    const base = allPatientsSnapshot.filter(
      (pt) =>
        !pt.is_cancelled &&
        (pt.b2b_partner_id === loggedInB2BPartner.id ||
          (pt.b2b_partner_name || '').toLowerCase() ===
            loggedInB2BPartner.partner_name.toLowerCase())
    );

    const fName = appliedPortalSearch.patientName.trim().toLowerCase();
    const fPatNo = appliedPortalSearch.patientNo.trim().toLowerCase();
    const fIpOp = appliedPortalSearch.ipOpNo.trim().toLowerCase();
    const fMobile = appliedPortalSearch.mobileNo.trim().toLowerCase();
    const fLabTest = appliedPortalSearch.labOrTest.trim().toLowerCase();

    return base.filter((pt) => {
      const fullName = `${pt.title || ''} ${pt.patient_name || ''}`.toLowerCase();
      if (fName && !fullName.includes(fName)) return false;
      if (fPatNo && !(pt.reg_no || '').toLowerCase().includes(fPatNo)) return false;
      if (
        fIpOp &&
        !(pt.patient_type || '').toLowerCase().includes(fIpOp) &&
        !(pt.reg_no || '').toLowerCase().includes(fIpOp)
      ) {
        return false;
      }
      if (fMobile && !(pt.phone || '').toLowerCase().includes(fMobile)) return false;
      if (fLabTest) {
        const testNames = (pt.tests || [])
          .map((t) => `${t.name} ${t.code}`)
          .join(' ')
          .toLowerCase();
        const matchesLabOrTest =
          (pt.reg_no || '').toLowerCase().includes(fLabTest) || testNames.includes(fLabTest);
        if (!matchesLabOrTest) return false;
      }
      return true;
    });
  }, [loggedInB2BPartner, allPatientsSnapshot, appliedPortalSearch]);

  const livePartnerDue = useMemo(() => {
    if (!loggedInB2BPartner) return 0;
    const latestFromList = partners.find(
      (item) =>
        item.id === loggedInB2BPartner.id ||
        item.partner_name.toLowerCase() === loggedInB2BPartner.partner_name.toLowerCase()
    );
    return Number((latestFromList ?? loggedInB2BPartner).balance_due || 0);
  }, [loggedInB2BPartner, partners]);

  function handleApplyPortalSearch(e: React.FormEvent) {
    e.preventDefault();
    setAppliedPortalSearch({ ...portalSearchInputs });
  }

  function handleResetPortalSearch() {
    const empty = {
      patientName: '',
      patientNo: '',
      ipOpNo: '',
      mobileNo: '',
      labOrTest: '',
    };
    setPortalSearchInputs(empty);
    setAppliedPortalSearch(empty);
  }

  function toggleReportSelection(id: string) {
    setSelectedReportIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAllReports() {
    if (selectedReportIds.length === partnerPatients.length) {
      setSelectedReportIds([]);
    } else {
      setSelectedReportIds(partnerPatients.map((pt) => pt.id));
    }
  }

  function handlePrintSelectedReports(withLetterhead: boolean) {
    const chosen = partnerPatients.filter((pt) => selectedReportIds.includes(pt.id));
    for (const pt of chosen) {
      generateA4Report(pt, labBranding, { withLetterhead });
    }
  }

  if (loggedInB2BPartner) {
    const displayUser =
      loggedInB2BPartner.contact_person ||
      loggedInB2BPartner.b2b_username ||
      loggedInB2BPartner.partner_name;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <header className="sticky top-0 z-30 bg-slate-900/95 border-b border-slate-800 backdrop-blur">
          <div className="max-w-7xl mx-auto px-4 md:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              {labBranding.logo_url && (
                <img
                  src={labBranding.logo_url}
                  alt="Lab Logo"
                  className="h-7 w-7 rounded object-contain bg-slate-950 p-0.5 shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white truncate">
                    {loggedInB2BPartner.partner_name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-950/90 border border-cyan-400/70 text-cyan-300 whitespace-nowrap">
                    DRN LAB LIMS
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {labBranding.print_lab_name || labBranding.lab_name || 'Diagnostic Lab'}
                </div>
              </div>
            </div>

            <nav className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPortalTab('orders')}
                style={
                  portalTab === 'orders'
                    ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                    : BLUE_BLACK_RADIANT_STYLE
                }
                className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-white transition-transform hover:scale-[1.02]"
              >
                Lab Orders
              </button>
              <button
                type="button"
                onClick={() => setPortalTab('reports')}
                style={
                  portalTab === 'reports'
                    ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                    : BLUE_BLACK_RADIANT_STYLE
                }
                className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-white transition-transform hover:scale-[1.02]"
              >
                Reports
              </button>
            </nav>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl bg-slate-700/90 border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-600"
              >
                <span className="text-red-500 text-sm leading-none">⚙</span>
                <span className="truncate max-w-[150px]">
                  {displayUser} <span className="text-slate-300">(Viewer)</span>
                </span>
                <span className="text-[10px] text-slate-300">▾</span>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-slate-900 border border-slate-700 p-1.5 shadow-2xl space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setShowProfilePanel((prev) => !prev);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-slate-800"
                  >
                    Profile &amp; Password
                  </button>
                  <button
                    type="button"
                    onClick={handleB2BLogoutToPartnerLogin}
                    style={RED_BLACK_RADIANT_BTN_STYLE}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-white"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="text-slate-400">
                Discount:{' '}
                <strong className="text-blue-300">
                  {loggedInB2BPartner.discount_percent}%
                </strong>
              </span>
              <span className="text-slate-400">
                Balance Due:{' '}
                <strong className="text-amber-400">₹{livePartnerDue.toFixed(2)}</strong>
              </span>
              {b2bPayMessage && (
                <span className="text-blue-300 font-medium">{b2bPayMessage}</span>
              )}
            </div>

            <form onSubmit={handleB2BPartnerPayDue} className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                step="0.01"
                value={b2bPayAmount}
                onChange={(e) => setB2bPayAmount(e.target.value)}
                placeholder="Pay amount (₹)"
                className="w-36 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="submit"
                style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-white transition-transform hover:scale-[1.02]"
              >
                Pay Due Now
              </button>
            </form>
          </div>

          {showProfilePanel && (
            <div className="bg-slate-900/95 border border-slate-700 rounded-xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h2 className="text-sm font-bold text-white">
                  Profile &amp; Change Password (OTP Verification)
                </h2>
                <button
                  type="button"
                  onClick={() => setShowProfilePanel(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  ✕ Close
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-slate-400">Username</div>
                  <div className="font-mono text-blue-300 font-semibold mt-0.5">
                    {loggedInB2BPartner.b2b_username || '—'}
                  </div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-slate-400">Mobile</div>
                  <div className="text-slate-200 mt-0.5">{loggedInB2BPartner.phone || '—'}</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="text-slate-400">Email</div>
                  <div className="text-slate-200 mt-0.5">{loggedInB2BPartner.email || '—'}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSendB2BPortalOtp('mobile')}
                  style={b2bChgChannel === 'mobile' ? BLUE_BLACK_RADIANT_ACTIVE_STYLE : undefined}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                    b2bChgChannel === 'mobile'
                      ? 'text-white'
                      : 'bg-slate-950 border-slate-700 text-slate-300'
                  }`}
                >
                  Send OTP to Mobile{' '}
                  {loggedInB2BPartner.phone
                    ? `(${maskContactTarget('mobile', loggedInB2BPartner.phone)})`
                    : '(None)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSendB2BPortalOtp('email')}
                  style={b2bChgChannel === 'email' ? BLUE_BLACK_RADIANT_ACTIVE_STYLE : undefined}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                    b2bChgChannel === 'email'
                      ? 'text-white'
                      : 'bg-slate-950 border-slate-700 text-slate-300'
                  }`}
                >
                  Send OTP to Gmail{' '}
                  {loggedInB2BPartner.email
                    ? `(${maskContactTarget('email', loggedInB2BPartner.email)})`
                    : '(None)'}
                </button>
              </div>

              {b2bChgOtpSent && !b2bChgOtpVerified && (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={b2bChgOtpInput}
                    onChange={(e) => setB2bChgOtpInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit OTP"
                    className="w-44 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-white text-center font-bold tracking-widest"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyB2BPortalOtp}
                    style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                    className="rounded-lg px-3.5 py-1.5 text-xs font-extrabold text-white"
                  >
                    Verify OTP
                  </button>
                </div>
              )}

              {b2bPassStatus && (
                <div className="text-xs font-medium text-blue-300">{b2bPassStatus}</div>
              )}

              <form onSubmit={handleUpdateB2BPortalPassword} className="flex flex-wrap gap-2">
                <input
                  type="password"
                  value={b2bNewPass}
                  onChange={(e) => setB2bNewPass(e.target.value)}
                  placeholder="Enter new B2B password"
                  className="w-60 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                  className="px-4 py-1.5 rounded-xl text-xs font-extrabold text-white"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}

          <form
            onSubmit={handleApplyPortalSearch}
            className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2"
          >
            <input
              type="text"
              value={portalSearchInputs.patientName}
              onChange={(e) =>
                setPortalSearchInputs((prev) => ({ ...prev, patientName: e.target.value }))
              }
              placeholder="Patient name"
              className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={portalSearchInputs.patientNo}
              onChange={(e) =>
                setPortalSearchInputs((prev) => ({ ...prev, patientNo: e.target.value }))
              }
              placeholder="Patient / Reg no"
              className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={portalSearchInputs.ipOpNo}
              onChange={(e) =>
                setPortalSearchInputs((prev) => ({ ...prev, ipOpNo: e.target.value }))
              }
              placeholder="IP / OP type"
              className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={portalSearchInputs.mobileNo}
              onChange={(e) =>
                setPortalSearchInputs((prev) => ({ ...prev, mobileNo: e.target.value }))
              }
              placeholder="Mobile no"
              className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={portalSearchInputs.labOrTest}
              onChange={(e) =>
                setPortalSearchInputs((prev) => ({ ...prev, labOrTest: e.target.value }))
              }
              placeholder="Lab no / Test name"
              className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
              className="rounded-xl px-3 py-1.5 text-xs font-extrabold text-white"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleResetPortalSearch}
              className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              Reset
            </button>
          </form>

          {portalTab === 'orders' ? (
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">
                  Lab Orders ({partnerPatients.length})
                </h2>
              </div>

              {partnerPatients.length === 0 ? (
                <div className="p-6 text-xs text-slate-400">
                  No B2B lab orders found for {loggedInB2BPartner.partner_name}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-400 text-[11px] uppercase">
                        <th className="py-2.5 px-3">Order Date</th>
                        <th className="py-2.5 px-3">Patient</th>
                        <th className="py-2.5 px-3">Reg / Lab No</th>
                        <th className="py-2.5 px-3">Registration Type</th>
                        <th className="py-2.5 px-3">Venue</th>
                        <th className="py-2.5 px-3">Referred By</th>
                        <th className="py-2.5 px-3">Ref. Center</th>
                        <th className="py-2.5 px-3">Tests</th>
                        <th className="py-2.5 px-3 text-right">Reports</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {partnerPatients.map((pt) => {
                        const badge = getOrderStatusBadge(pt);
                        return (
                          <tr key={pt.id} className="hover:bg-slate-800/40 align-top">
                            <td className="py-2.5 px-3 font-mono text-slate-300 whitespace-nowrap">
                              {pt.visit_date}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-white">
                                {pt.title} {pt.patient_name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {pt.age} {pt.age_unit}/{pt.gender}
                                {pt.phone ? ` • ${pt.phone}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-blue-300 whitespace-nowrap">
                              {pt.reg_no}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                              {pt.patient_type || 'B2B'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {pt.address || labBranding.address || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {pt.referring_doctor || 'Self'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {pt.b2b_partner_name || loggedInB2BPartner.partner_name}
                            </td>
                            <td className="py-2.5 px-3 space-y-1">
                              <span className="inline-block px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 text-[11px]">
                                {(pt.tests || []).length} Lab Tests
                              </span>
                              <div>
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-medium ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    generateA4Report(pt, labBranding, {
                                      withLetterhead: true,
                                    })
                                  }
                                  style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white"
                                >
                                  Show
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDetailPatient(pt)}
                                  className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                                >
                                  Details
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
              <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">
                  Reports ({partnerPatients.length})
                </h2>
                {selectedReportIds.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-300">
                      {selectedReportIds.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePrintSelectedReports(true)}
                      style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                      className="px-3 py-1 rounded-xl text-xs font-extrabold text-white"
                    >
                      Print selected (With LH)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintSelectedReports(false)}
                      className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1 text-xs font-medium text-slate-200"
                    >
                      Print selected (No LH)
                    </button>
                  </div>
                )}
              </div>

              {partnerPatients.length === 0 ? (
                <div className="p-6 text-xs text-slate-400">
                  No reports available yet for {loggedInB2BPartner.partner_name}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-400 text-[11px] uppercase">
                        <th className="py-2.5 px-3 w-8">
                          <input
                            type="checkbox"
                            checked={
                              partnerPatients.length > 0 &&
                              selectedReportIds.length === partnerPatients.length
                            }
                            onChange={toggleSelectAllReports}
                            aria-label="Select all reports"
                          />
                        </th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3">IP/OP</th>
                        <th className="py-2.5 px-3">Reg / Lab No</th>
                        <th className="py-2.5 px-3">Ref. By</th>
                        <th className="py-2.5 px-3">Ref. Center</th>
                        <th className="py-2.5 px-3">Prescribed Tests</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {partnerPatients.map((pt) => {
                        const isChecked = selectedReportIds.includes(pt.id);
                        const isMenuOpen = openPrintMenuId === pt.id;
                        return (
                          <tr key={pt.id} className="hover:bg-slate-800/40 align-top">
                            <td className="py-2.5 px-3">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleReportSelection(pt.id)}
                                aria-label={`Select ${pt.patient_name}`}
                              />
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-300 whitespace-nowrap">
                              {pt.visit_date}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-white">
                              {pt.title} {pt.patient_name}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                              {pt.patient_type === 'B2B' ? 'B2B' : 'OP'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-blue-300 whitespace-nowrap">
                              {pt.reg_no}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {pt.referring_doctor || 'Self'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {pt.b2b_partner_name || loggedInB2BPartner.partner_name}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap gap-1">
                                {(pt.tests || []).length === 0 ? (
                                  <span className="text-slate-500">—</span>
                                ) : (
                                  (pt.tests || []).map((t) => (
                                    <span
                                      key={t.id}
                                      className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] text-slate-200"
                                    >
                                      {t.code || t.name}
                                    </span>
                                  ))
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap relative">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    generateA4Report(pt, labBranding, {
                                      withLetterhead: true,
                                    })
                                  }
                                  style={ROYAL_BLUE_YELLOW_BTN_STYLE}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white"
                                >
                                  Show
                                </button>
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenPrintMenuId(isMenuOpen ? null : pt.id)
                                    }
                                    className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                                  >
                                    Print ▾
                                  </button>
                                  {isMenuOpen && (
                                    <div className="absolute right-0 mt-1 z-30 w-48 rounded-lg bg-slate-900 border border-slate-700 p-1 shadow-2xl text-left">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenPrintMenuId(null);
                                          generateA4Report(pt, labBranding, {
                                            withLetterhead: true,
                                          });
                                        }}
                                        className="w-full text-left px-2.5 py-1.5 rounded text-[11px] text-white hover:bg-slate-800"
                                      >
                                        Print (With LH)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenPrintMenuId(null);
                                          generateA4Report(pt, labBranding, {
                                            withLetterhead: false,
                                          });
                                        }}
                                        className="w-full text-left px-2.5 py-1.5 rounded text-[11px] text-white hover:bg-slate-800"
                                      >
                                        Print (No LH)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenPrintMenuId(null);
                                          generateA4Report(pt, labBranding, {
                                            withLetterhead: true,
                                            downloadOnly: true,
                                          });
                                        }}
                                        className="w-full text-left px-2.5 py-1.5 rounded text-[11px] text-blue-300 hover:bg-slate-800"
                                      >
                                        Download PDF (With LH)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenPrintMenuId(null);
                                          generateA4Report(pt, labBranding, {
                                            withLetterhead: false,
                                            downloadOnly: true,
                                          });
                                        }}
                                        className="w-full text-left px-2.5 py-1.5 rounded text-[11px] text-blue-300 hover:bg-slate-800"
                                      >
                                        Download PDF (No LH)
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {detailPatient && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      {detailPatient.title} {detailPatient.patient_name} ({detailPatient.reg_no})
                    </h3>
                    <p className="text-xs text-slate-400">
                      Date: {detailPatient.visit_date} • Net: ₹
                      {Number(detailPatient.net_payable || 0).toFixed(0)} • Due: ₹
                      {Number(detailPatient.balance_due || 0).toFixed(0)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailPatient(null)}
                    className="rounded-lg bg-slate-800 px-3 py-1 text-xs text-slate-200"
                  >
                    ✕ Close
                  </button>
                </div>

                <div className="space-y-3">
                  {(detailPatient.tests || []).map((test) => (
                    <div
                      key={test.id}
                      className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2"
                    >
                      <div className="text-xs font-bold text-blue-300">{test.name}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {(test.parameters || []).map((param) => {
                          const val = detailPatient.results?.[param.id] ?? '';
                          const flag = evaluateB2BFlag(
                            val,
                            param,
                            detailPatient.gender,
                            Number(detailPatient.age) || undefined
                          );
                          const isAbn = Boolean(val) && flag !== 'N';
                          return (
                            <div
                              key={param.id}
                              className={`rounded px-2.5 py-1.5 border flex items-center justify-between ${
                                isAbn
                                  ? 'bg-red-950/60 border-red-500/60 text-white font-bold'
                                  : 'bg-slate-900 border-slate-800 text-slate-200'
                              }`}
                            >
                              <span className="truncate">{param.name}</span>
                              <span className="font-mono">
                                {val || 'Pending'} {param.unit}
                                {isAbn && <span className="ml-1 text-amber-300">[{flag}]</span>}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!loading && !isLabAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900/95 border border-blue-800/70 rounded-2xl p-6 space-y-5 shadow-2xl">
          <div className="text-center border-b border-slate-800 pb-4">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-950/90 border border-cyan-400/70 text-cyan-300">
              DRN LAB LIMS
            </span>
            <h1 className="text-2xl font-bold text-white mt-2">B2B Partner Login</h1>
            <p className="text-xs text-slate-400 mt-1">
              Sign in with the Username &amp; Password created for your B2B Partner Lab
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl bg-red-950/80 border border-red-500/60 text-xs font-semibold text-red-200">
              {loginError}
            </div>
          )}

          {b2bForgotOpen ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h2 className="text-sm font-bold text-sky-400">B2B Forgot Password OTP</h2>
                <button
                  type="button"
                  onClick={() => {
                    setB2bForgotOpen(false);
                    setB2bForgotTarget(null);
                    setB2bForgotMsg('');
                  }}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  ← Back
                </button>
              </div>
              {b2bForgotMsg && (
                <div className="p-2.5 rounded-lg bg-slate-950 border border-sky-700/50 text-xs text-sky-200">
                  {b2bForgotMsg}
                </div>
              )}
              {!b2bForgotTarget ? (
                <form onSubmit={handleFindB2BForgot} className="space-y-3">
                  <input
                    type="text"
                    required
                    value={b2bForgotUser}
                    onChange={(e) => setB2bForgotUser(e.target.value)}
                    placeholder="Enter registered B2B username or Gmail"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white"
                  />
                  <button
                    type="submit"
                    style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                    className="w-full py-2.5 rounded-xl font-extrabold text-xs text-white"
                  >
                    Find Account
                  </button>
                </form>
              ) : !b2bForgotVerified ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSendB2BForgotOtp('mobile')}
                      style={
                        b2bForgotChannel === 'mobile'
                          ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                          : BLUE_BLACK_RADIANT_STYLE
                      }
                      className="rounded-lg py-2 text-xs font-bold text-white"
                    >
                      Mobile OTP{' '}
                      {b2bForgotTarget.phone
                        ? `(${maskContactTarget('mobile', b2bForgotTarget.phone)})`
                        : '(None)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendB2BForgotOtp('email')}
                      style={
                        b2bForgotChannel === 'email'
                          ? BLUE_BLACK_RADIANT_ACTIVE_STYLE
                          : BLUE_BLACK_RADIANT_STYLE
                      }
                      className="rounded-lg py-2 text-xs font-bold text-white"
                    >
                      Gmail OTP{' '}
                      {b2bForgotTarget.email
                        ? `(${maskContactTarget('email', b2bForgotTarget.email)})`
                        : '(None)'}
                    </button>
                  </div>
                  <form onSubmit={handleVerifyB2BForgotOtp} className="space-y-2.5">
                    <input
                      type="text"
                      maxLength={6}
                      required
                      value={b2bForgotOtpCode}
                      onChange={(e) => setB2bForgotOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder={
                        b2bForgotOtpSent ? 'Enter 6-digit OTP' : 'Select Mobile or Gmail OTP'
                      }
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-center text-base font-bold tracking-widest text-white"
                    />
                    <button
                      type="submit"
                      style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                      className="w-full rounded-xl py-2 text-xs font-extrabold text-white"
                    >
                      Verify OTP
                    </button>
                  </form>
                </div>
              ) : (
                <form onSubmit={handleSaveB2BResetPassword} className="space-y-2.5">
                  <input
                    type="password"
                    required
                    value={b2bResetPassword}
                    onChange={(e) => setB2bResetPassword(e.target.value)}
                    placeholder="Enter new B2B password"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white"
                  />
                  <button
                    type="submit"
                    style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                    className="w-full py-2.5 rounded-xl font-extrabold text-xs text-white"
                  >
                    Save New Password
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleB2BPartnerLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-blue-300 mb-1">
                  B2B Username *
                </label>
                <input
                  type="text"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="Enter B2B login username"
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-blue-300 mb-1">
                  B2B Password *
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter B2B login password"
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
                <div className="mt-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setB2bForgotOpen(true);
                      setB2bForgotUser(loginUsername);
                      setB2bForgotTarget(null);
                      setB2bForgotMsg('');
                    }}
                    className="text-[11px] text-sky-400 hover:text-sky-300 underline"
                  >
                    forgot password click
                  </button>
                </div>
              </div>

              <button
                type="submit"
                style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                className="w-full py-2.5 rounded-xl font-extrabold text-sm text-white"
              >
                Login to B2B Portal
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
            <Link href="/" className="text-blue-400 hover:underline font-semibold">
              ← Main / Client Lab Login
            </Link>
            <Link href="/lab?from=b2b" className="text-slate-400 hover:underline">
              Lab Workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900/90 border border-blue-900/50 rounded-2xl p-5 shadow-xl">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-white tracking-tight">
                B2B Partner Labs &amp; Collection Centers
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-950/90 border border-cyan-400/70 text-cyan-300">
                DRN LAB LIMS
              </span>
            </div>
            <p className="text-sm text-blue-300 mt-1">
              Register B2B Clinics/Labs with Login Username &amp; Password, Set Discount Rates
              &amp; Settle Balances
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-slate-950 border border-blue-800/60 rounded-xl px-4 py-2 text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Total B2B Receivable
              </div>
              <div className="text-lg font-bold text-amber-400">
                ₹{totalPendingB2B.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
            </div>
            <Link
              href="/lab"
              style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
              className="px-4 py-2.5 rounded-xl font-extrabold text-sm text-white transition-transform hover:scale-[1.02]"
            >
              ← Back to Lab Software
            </Link>
            <button
              type="button"
              onClick={handleLogoutEverywhere}
              style={RED_BLACK_RADIANT_BTN_STYLE}
              className="px-4 py-2.5 rounded-xl font-extrabold text-sm text-white transition-transform hover:scale-[1.02]"
            >
              Logout
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-4 rounded-xl border text-sm font-medium ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200'
                : 'bg-red-950/80 border-red-500/50 text-red-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <form
          onSubmit={handleRegisterB2BPartner}
          className="bg-slate-900/90 border border-blue-900/50 rounded-2xl p-6 space-y-5 shadow-xl"
        >
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-lg font-bold text-white">
              + Register New B2B Partner Lab / Clinic / Collection Center
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Set a B2B Username &amp; Password so the partner lab can log in directly to view
              their B2B portal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                Partner Lab / Clinic Name *
              </label>
              <input
                type="text"
                required
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="e.g. Sri Sai Diagnostic Center"
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                Contact Person / Doctor Name
              </label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. Dr. Ramesh Kumar"
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                Phone / WhatsApp Number (for OTP)
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                B2B Login Username *
              </label>
              <input
                type="text"
                required
                value={b2bUsername}
                onChange={(e) => setB2bUsername(e.target.value)}
                placeholder="e.g. srisai_b2b"
                className="w-full rounded-lg bg-slate-950 border border-blue-700/70 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                B2B Login Password *
              </label>
              <input
                type="text"
                required
                value={b2bPassword}
                onChange={(e) => setB2bPassword(e.target.value)}
                placeholder="Set partner password"
                className="w-full rounded-lg bg-slate-950 border border-blue-700/70 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                Gmail / Email Address (for OTP)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@gmail.com"
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                Address / Place
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Town / Taluk / Area"
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                B2B Discount %
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-blue-300 mb-1">
                GST / Reg No.
              </label>
              <input
                type="text"
                value={gstNo}
                onChange={(e) => setGstNo(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
              className="px-5 py-2.5 rounded-xl font-extrabold text-sm text-white transition-transform hover:scale-[1.02]"
            >
              {saving ? 'Saving Partner...' : '+ Register B2B Partner Lab'}
            </button>
          </div>
        </form>

        <div className="bg-slate-900/90 border border-blue-900/50 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-white">
              Registered B2B Partner Ledger ({partners.length})
            </h2>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search partner lab, username, phone..."
              className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white md:w-72 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {loading ? (
            <p className="text-sm text-slate-400">Loading B2B partners...</p>
          ) : filteredPartners.length === 0 ? (
            <p className="text-sm text-slate-400">
              No B2B partners registered yet. Add your first partner lab above!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-blue-300 text-xs uppercase">
                    <th className="py-2.5 px-3">Partner Lab / Clinic</th>
                    <th className="py-2.5 px-3">B2B Login Credentials</th>
                    <th className="py-2.5 px-3">Contact &amp; Address</th>
                    <th className="py-2.5 px-3">B2B Discount</th>
                    <th className="py-2.5 px-3">Balance Due</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredPartners.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-3">
                        <div className="font-bold text-white">{p.partner_name}</div>
                        {p.gst_no && (
                          <div className="text-xs text-slate-400">GST/Reg: {p.gst_no}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div>
                          <span className="text-slate-400">User:</span>{' '}
                          <span className="font-mono text-blue-300 font-bold">
                            {p.b2b_username || '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400">Pass:</span>{' '}
                          <span className="font-mono text-blue-200">
                            {p.b2b_password || '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-300">
                        <div>{p.contact_person || '—'}</div>
                        <div className="text-xs text-slate-400">
                          {p.phone} {p.address ? `• ${p.address}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-950 border border-blue-700 text-blue-200">
                          {p.discount_percent}% Off
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-amber-400">
                        ₹{Number(p.balance_due || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSettlingPartner(p);
                              setSettleAmount(String(p.balance_due || ''));
                            }}
                            style={BLUE_BLACK_RADIANT_STYLE}
                            className="px-3 py-1.5 rounded-xl text-xs font-extrabold text-white"
                          >
                            Settle Balance
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeletePartner(p)}
                            style={RED_BLACK_RADIANT_BTN_STYLE}
                            className="px-3 py-1.5 rounded-xl text-xs font-extrabold text-white"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {pendingDeletePartner && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="bg-slate-900 border border-red-600/80 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
              <h3 className="text-lg font-bold text-white">Delete B2B Partner?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Remove <strong className="text-white">{pendingDeletePartner.partner_name}</strong>{' '}
                from the B2B partner ledger? This cannot be undone.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingDeletePartner(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmDeletePartner()}
                  style={RED_BLACK_RADIANT_BTN_STYLE}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold text-white"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {settlingPartner && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <form
              onSubmit={handleRecordSettlement}
              className="bg-slate-900 border border-blue-700 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl"
            >
              <h3 className="text-lg font-bold text-white">
                Settle B2B Balance — {settlingPartner.partner_name}
              </h3>
              <p className="text-xs text-slate-400">
                Current Pending Balance:{' '}
                <span className="text-amber-400 font-bold">
                  ₹{Number(settlingPartner.balance_due || 0).toFixed(2)}
                </span>
              </p>
              <div>
                <label className="block text-xs font-semibold text-blue-300 mb-1">
                  Amount Received Now (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettlingPartner(null)}
                  style={RED_BLACK_RADIANT_BTN_STYLE}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={BLUE_BLACK_RADIANT_ACTIVE_STYLE}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold text-white"
                >
                  {saving ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}