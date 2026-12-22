'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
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

function formatOtpBanner(infoText: string, code: string): string {
  if (process.env.NODE_ENV === 'development') {
    return `${infoText} (Dev OTP: ${code})`;
  }
  return infoText;
}

export default function B2BPartnerManagementPage() {
  const router = useRouter();

  const [partners, setPartners] = useState<B2BPartner[]>([]);
  const [allPatientsSnapshot, setAllPatientsSnapshot] = useState<PatientLabRecord[]>([]);
  const [labId, setLabId] = useState<string | null>(null);
  const [isLabAuthenticated, setIsLabAuthenticated] = useState(true);
  const [loggedInB2BPartner, setLoggedInB2BPartner] = useState<B2BPartner | null>(null);
  const [pendingDeletePartner, setPendingDeletePartner] = useState<B2BPartner | null>(null);

  const [labBranding, setLabBranding] = useState<LabBrandingConfig>({
    lab_name: 'DRN DIAGNOSTIC LABORATORY',
    print_lab_name: 'DRN DIAGNOSTIC LABORATORY',
    address: 'JTS Complex, MM Hills Main Road, Cowdalli - 571320',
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

  // B2B Portal Change Password via Registered Mobile / Gmail OTP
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

  // New B2B Partner Registration Form (includes Username & Password)
  const [partnerName, setPartnerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstNo, setGstNo] = useState('');
  const [b2bUsername, setB2bUsername] = useState('');
  const [b2bPassword, setB2bPassword] = useState('');
  const [discountPercent, setDiscountPercent] = useState('15');

  // B2B Partner Login Form State + Forgot Password OTP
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

  // Settle Balance Modal State
  const [settlingPartner, setSettlingPartner] = useState<B2BPartner | null>(null);
  const [settleAmount, setSettleAmount] = useState('');

  function refreshLocalSnapshots() {
    if (typeof window === 'undefined') return;
    try {
      const cached = localStorage.getItem('drn_b2b_partners');
      if (cached) {
        setPartners(JSON.parse(cached));
      }
      const rawPatients = localStorage.getItem('drn_lab_patients_v1');
      if (rawPatients) {
        setAllPatientsSnapshot(JSON.parse(rawPatients));
      }
      const cachedBranding = localStorage.getItem('drn_lab_branding_v1');
      if (cachedBranding) {
        const parsedBranding = JSON.parse(cachedBranding);
        setLabBranding((prev) => ({ ...prev, ...parsedBranding }));
      }
    } catch {
      // Ignore parse errors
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
            localStorage.setItem('drn_b2b_partners', JSON.stringify(next));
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
              next = prev.filter((p) => String(p.id) !== String(payload.old?.id || ''));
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
            localStorage.setItem('drn_lab_patients_v1', JSON.stringify(next));
            return next;
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [labId]);

  function loadCachedPartners(): B2BPartner[] {
    if (typeof window === 'undefined') return [];
    try {
      const cached = localStorage.getItem('drn_b2b_partners');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  }

  async function savePartnersCache(list: B2BPartner[]) {
    setPartners(list);
    if (typeof window !== 'undefined') {
      localStorage.setItem('drn_b2b_partners', JSON.stringify(list));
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
      refreshLocalSnapshots();
      const cachedList = loadCachedPartners();
      if (cachedList.length > 0) setPartners(cachedList);

      let activeSession: B2BPartner | null = null;
      let cameFromLab = false;

      if (typeof window !== 'undefined') {
        const savedSession = sessionStorage.getItem('drn_active_b2b_partner');
        if (savedSession) {
          activeSession = JSON.parse(savedSession);
          setLoggedInB2BPartner(activeSession);
        }

        const ref = document.referrer || '';
        const params = new URLSearchParams(window.location.search);
        const isExplicitPartnerLogin = params.get('mode') === 'partner';
        const hasLabFlag =
          params.get('from') === 'lab' ||
          sessionStorage.getItem('drn_lab_session_active') === '1' ||
          localStorage.getItem('drn_lab_branding_v1') !== null ||
          localStorage.getItem('drn_lab_patients_v1') !== null;

        if (!activeSession && !isExplicitPartnerLogin && (ref.includes('/lab') || hasLabFlag)) {
          cameFromLab = true;
          sessionStorage.setItem('drn_lab_session_active', '1');
        }
      }

      let userId: string | null = null;
      try {
        const { data: authData } = await supabase.auth.getUser();
        userId = authData?.user?.id || null;
      } catch {
        userId = null;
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
        await savePartnersCache(merged);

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

    const basePayload: Omit<B2BPartner, 'id'> = {
      lab_id: labId,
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
        lab_id: labId && !String(labId).startsWith('LAB-') ? labId : null,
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
      await savePartnersCache(updated);

      if (error) {
        setStatusMsg({
          type: 'ok',
          text: `B2B Partner "${basePayload.partner_name}" saved with login credentials!`,
        });
      } else {
        setStatusMsg({
          type: 'ok',
          text: `B2B Partner "${basePayload.partner_name}" registered successfully! Username: ${cleanUsername}`,
        });
      }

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
      await savePartnersCache(updated);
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
    await savePartnersCache(updated);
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
    await savePartnersCache(updatedList);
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
      sessionStorage.removeItem('drn_active_b2b_partner');
      sessionStorage.removeItem('drn_lab_session_active');
    }
    router.push('/');
  }

  function handleB2BLogoutToPartnerLogin() {
    setLoggedInB2BPartner(null);
    setB2bPayMessage(null);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('drn_active_b2b_partner');
    }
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
    await savePartnersCache(updatedList);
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
      await savePartnersCache(updatedList);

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
      await savePartnersCache(updated);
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
    return allPatientsSnapshot.filter(
      (pt) =>
        !pt.is_cancelled &&
        (pt.b2b_partner_id === loggedInB2BPartner.id ||
          (pt.b2b_partner_name || '').toLowerCase() ===
            loggedInB2BPartner.partner_name.toLowerCase())
    );
  }, [loggedInB2BPartner, allPatientsSnapshot]);

  const livePartnerDue = useMemo(() => {
    if (!loggedInB2BPartner) return 0;
    const latestFromList = partners.find(
      (item) =>
        item.id === loggedInB2BPartner.id ||
        item.partner_name.toLowerCase() === loggedInB2BPartner.partner_name.toLowerCase()
    );
    return Number((latestFromList ?? loggedInB2BPartner).balance_due || 0);
  }, [loggedInB2BPartner, partners]);

  if (loggedInB2BPartner) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900/95 border border-blue-800/60 rounded-2xl p-5 shadow-xl">
            <div>
              <span className="text-xs uppercase tracking-wider font-bold text-emerald-400">
                B2B Partner Portal
              </span>
              <h1 className="text-2xl font-bold text-white mt-0.5">
                {loggedInB2BPartner.partner_name}
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Contact: {loggedInB2BPartner.contact_person || '—'} • Phone:{' '}
                {loggedInB2BPartner.phone || '—'} • Discount: {loggedInB2BPartner.discount_percent}%
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-right">
                <div className="text-[11px] text-slate-400 uppercase">Balance Due</div>
                <div className="text-lg font-bold text-amber-400">
                  ₹{livePartnerDue.toFixed(2)}
                </div>
              </div>
              <button
                type="button"
                onClick={handleB2BLogoutToPartnerLogin}
                className="btn-radiant-danger px-4 py-2.5 rounded-xl text-xs font-bold text-white"
              >
                Logout (B2B)
              </button>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-amber-700/50 rounded-2xl p-5 space-y-3 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  B2B Bill Due &amp; Payment Settlement
                </h2>
                <p className="text-xs text-slate-400">
                  Synced automatically with due amounts entered by the main lab.
                </p>
              </div>
              <form onSubmit={handleB2BPartnerPayDue} className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={b2bPayAmount}
                  onChange={(e) => setB2bPayAmount(e.target.value)}
                  placeholder="Enter Pay Amount (₹)"
                  className="w-40 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  className="btn-radiant px-4 py-2 rounded-xl text-xs font-bold text-white"
                >
                  Pay Due Now
                </button>
              </form>
            </div>
            {b2bPayMessage && (
              <div className="text-xs font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-600/40 rounded-lg px-3 py-2">
                {b2bPayMessage}
              </div>
            )}
          </div>

          <div className="bg-slate-900/90 border border-blue-900/50 rounded-2xl p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-white">
              Partner Samples, Due &amp; A4 Reports ({partnerPatients.length})
            </h2>
            {partnerPatients.length === 0 ? (
              <p className="text-sm text-slate-400">
                No B2B samples found yet for {loggedInB2BPartner.partner_name}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-blue-300 text-xs uppercase">
                      <th className="py-2.5 px-3">Reg No &amp; Date</th>
                      <th className="py-2.5 px-3">Patient</th>
                      <th className="py-2.5 px-3">Tests</th>
                      <th className="py-2.5 px-3">Net / Due</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">A4 Report (LH / No LH)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {partnerPatients.map((pt) => (
                      <tr key={pt.id} className="hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 text-xs">
                          <div className="font-mono text-blue-300 font-bold">{pt.reg_no}</div>
                          <div className="text-slate-400">{pt.visit_date}</div>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-white">
                          {pt.title} {pt.patient_name}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-300">
                          {(pt.tests || []).map((t) => t.name).join(', ') || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          <div className="font-bold text-emerald-300">
                            Net: ₹{Number(pt.net_payable || 0).toFixed(0)}
                          </div>
                          <div className="font-bold text-amber-400">
                            Due: ₹{Number(pt.balance_due || 0).toFixed(0)}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          <span className="px-2.5 py-1 rounded-full bg-blue-950 border border-blue-700 text-blue-200 font-bold">
                            {pt.results_entered ? 'Report Ready' : pt.sample_status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                generateA4Report(pt, labBranding, {
                                  withLetterhead: true,
                                  downloadOnly: true,
                                })
                              }
                              className="btn-radiant px-2.5 py-1 rounded text-xs font-bold text-white"
                            >
                              Download A4 (With LH)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                generateA4Report(pt, labBranding, {
                                  withLetterhead: false,
                                  downloadOnly: true,
                                })
                              }
                              className="btn-radiant px-2.5 py-1 rounded text-xs font-bold text-white"
                            >
                              Download A4 (No LH)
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

          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-xl">
            <h2 className="text-base font-bold text-white">
              Settings — Change Password (Registered Mobile / Gmail OTP)
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSendB2BPortalOtp('mobile')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                  b2bChgChannel === 'mobile'
                    ? 'bg-sky-600 border-sky-400 text-white'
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
                className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                  b2bChgChannel === 'email'
                    ? 'bg-sky-600 border-sky-400 text-white'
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
                  className="w-44 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white text-center font-bold tracking-widest"
                />
                <button
                  type="button"
                  onClick={handleVerifyB2BPortalOtp}
                  className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white"
                >
                  Verify OTP
                </button>
              </div>
            )}

            {b2bPassStatus && (
              <div className="text-xs font-semibold text-emerald-300">{b2bPassStatus}</div>
            )}

            <form onSubmit={handleUpdateB2BPortalPassword} className="flex flex-wrap gap-2">
              <input
                type="password"
                value={b2bNewPass}
                onChange={(e) => setB2bNewPass(e.target.value)}
                placeholder="Enter new B2B password"
                className="w-60 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="btn-radiant px-4 py-2 rounded-xl text-xs font-bold text-white"
              >
                Update Password
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (!loading && !isLabAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900/95 border border-blue-800/70 rounded-2xl p-6 space-y-5 shadow-2xl">
          <div className="text-center border-b border-slate-800 pb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
              DRN DIGITAL LAB SOFTWARE
            </span>
            <h1 className="text-2xl font-bold text-white mt-1">B2B Partner Login</h1>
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
                    className="btn-radiant w-full py-2.5 rounded-xl font-bold text-xs text-white"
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
                      className={`rounded-lg py-2 text-xs font-bold border ${
                        b2bForgotChannel === 'mobile'
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-slate-950 border-slate-700 text-slate-300'
                      }`}
                    >
                      Mobile OTP{' '}
                      {b2bForgotTarget.phone
                        ? `(${maskContactTarget('mobile', b2bForgotTarget.phone)})`
                        : '(None)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendB2BForgotOtp('email')}
                      className={`rounded-lg py-2 text-xs font-bold border ${
                        b2bForgotChannel === 'email'
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-slate-950 border-slate-700 text-slate-300'
                      }`}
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
                      placeholder={b2bForgotOtpSent ? 'Enter 6-digit OTP' : 'Select Mobile or Gmail OTP'}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-center text-base font-bold tracking-widest text-white"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white"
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
                    className="btn-radiant w-full py-2.5 rounded-xl font-bold text-xs text-white"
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
                className="btn-radiant w-full py-2.5 rounded-xl font-bold text-sm text-white"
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
            <h1 className="text-2xl font-bold text-white tracking-tight">
              B2B Partner Labs &amp; Collection Centers
            </h1>
            <p className="text-sm text-blue-300 mt-1">
              Register B2B Clinics/Labs with Login Username &amp; Password, Set Discount Rates &amp; Settle Balances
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
              className="btn-radiant px-4 py-2.5 rounded-xl font-semibold text-sm text-white"
            >
              ← Back to Lab Software
            </Link>
            <button
              type="button"
              onClick={handleLogoutEverywhere}
              className="btn-radiant-danger px-4 py-2.5 rounded-xl font-semibold text-sm text-white"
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
              Set a B2B Username &amp; Password so the partner lab can log in directly to view their B2B portal.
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
              className="btn-radiant px-5 py-2.5 rounded-xl font-semibold text-sm text-white"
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
                          <span className="font-mono text-emerald-300">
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
                            className="btn-radiant px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
                          >
                            Settle Balance
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeletePartner(p)}
                            className="btn-radiant-danger px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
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
                  className="btn-radiant-danger px-4 py-2 rounded-lg text-xs font-semibold text-white"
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
                  className="btn-radiant-danger px-4 py-2 rounded-lg text-xs font-semibold text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-radiant px-4 py-2 rounded-lg text-xs font-semibold text-white"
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