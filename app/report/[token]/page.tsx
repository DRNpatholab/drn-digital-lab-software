'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import {
  buildA4ReportHtml,
  generateA4Report,
  LabBrandingConfig,
  PatientLabRecord,
} from '@/lib/labPrintHelpers';

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || 'https://placeholder.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || 'placeholder-anon-key'
  );
}

function pickFirstString(...vals: unknown[]): string {
  for (const v of vals) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function readCachedLabBranding(labId?: string): Record<string, any> {
  if (typeof window === 'undefined') return {};
  try {
    const activeRaw = localStorage.getItem('drn_active_lab');
    if (activeRaw) {
      const active = JSON.parse(activeRaw);
      if (active && (!labId || String(active.id) === String(labId))) {
        return active;
      }
    }
    const listRaw = localStorage.getItem('drn_saas_labs');
    if (listRaw) {
      const list = JSON.parse(listRaw);
      if (Array.isArray(list) && labId) {
        const match = list.find((l: any) => String(l?.id) === String(labId));
        if (match) return match;
      }
    }
  } catch {
    // Ignore storage parse errors
  }
  return {};
}

function normalizeBranding(raw: Record<string, any>, payloadObj?: any): LabBrandingConfig {
  const embeddedLab =
    payloadObj?.lab || payloadObj?.lab_branding || payloadObj?.branding || {};
  const src = { ...embeddedLab, ...raw };

  const labName = pickFirstString(
    src.lab_name,
    src.name,
    src.print_lab_name,
    'DIAGNOSTIC LABORATORY'
  );
  const printLabName = pickFirstString(src.print_lab_name, src.lab_name, labName);

  return {
    lab_name: labName,
    print_lab_name: printLabName,
    lab_name_font: pickFirstString(src.lab_name_font, src.font_family),
    lab_name_color: pickFirstString(src.lab_name_color, src.brand_color, '#1e3a8a'),
    address: pickFirstString(src.address, src.lab_address, src.location),
    phone: pickFirstString(src.phone, src.mobile, src.contact_phone),
    email: pickFirstString(src.email, src.lab_email),
    logo_url: pickFirstString(src.logo_url, src.lab_logo_url, src.logo),
    iso_logo_url: pickFirstString(src.iso_logo_url, src.certificate_logo_url),
    timings_mon_sat: pickFirstString(src.timings_mon_sat, src.mon_sat_timings),
    timings_sunday: pickFirstString(src.timings_sunday, src.sunday_timings),
    tech_name: pickFirstString(
      src.tech_name,
      src.technician_name,
      src.lab_tech_name,
      'AUTHORIZED SIGNATORY'
    ),
    tech_signature_url: pickFirstString(
      src.tech_signature_url,
      src.tech_signature,
      src.technician_signature_url
    ),
    pathologist_name: pickFirstString(
      src.pathologist_name,
      src.doctor_name,
      src.consultant_name,
      'AUTHORIZED SIGNATORY'
    ),
    pathologist_signature_url: pickFirstString(
      src.pathologist_signature_url,
      src.pathologist_signature,
      src.doctor_signature_url
    ),
    microbiologist_name: pickFirstString(src.microbiologist_name),
    microbiologist_signature_url: pickFirstString(
      src.microbiologist_signature_url,
      src.microbiologist_signature
    ),
    biochemist_name: pickFirstString(src.biochemist_name),
    biochemist_signature_url: pickFirstString(
      src.biochemist_signature_url,
      src.biochemist_signature
    ),
  };
}

function PublicReportContent() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || '').trim();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [patient, setPatient] = useState<PatientLabRecord | null>(null);
  const [labProfile, setLabProfile] = useState<LabBrandingConfig>({
    lab_name: 'DIAGNOSTIC LABORATORY',
    print_lab_name: 'DIAGNOSTIC LABORATORY',
    address: '',
    tech_name: 'AUTHORIZED SIGNATORY',
    pathologist_name: 'AUTHORIZED SIGNATORY',
  });

  useEffect(() => {
    if (!token) {
      setError('Invalid report link.');
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const supabase = getSupabase();
        const { data: row, error: fetchErr } = await supabase
          .from('lab_patients')
          .select('lab_id, payload, is_cancelled')
          .eq('report_token', token)
          .maybeSingle();

        if (fetchErr || !row?.payload || row.is_cancelled) {
          setError('Report not found or link has expired.');
          setLoading(false);
          return;
        }

        const payloadObj = row.payload as PatientLabRecord;
        setPatient(payloadObj);

        const cachedLab = readCachedLabBranding(row.lab_id);
        let merged: Record<string, any> = { ...cachedLab };

        if (row.lab_id) {
          const [labRes, profRes] = await Promise.all([
            supabase.from('labs').select('*').eq('id', row.lab_id).maybeSingle(),
            supabase.from('lab_profiles').select('*').eq('id', row.lab_id).maybeSingle(),
          ]);

          merged = {
            ...merged,
            ...(profRes?.data || {}),
            ...(labRes?.data || {}),
          };
        }

        setLabProfile(normalizeBranding(merged, payloadObj));
      } catch {
        setError('Unable to load report right now.');
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
        Loading diagnostic report...
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="min-h-screen bg-slate-950 text-red-300 flex items-center justify-center p-6 text-center">
        <div className="bg-slate-900 border border-red-800 rounded-2xl p-6 max-w-md">
          <h1 className="text-lg font-bold text-white mb-2">Report Unavailable</h1>
          <p className="text-sm">{error || 'Invalid report token.'}</p>
        </div>
      </div>
    );
  }

  const reportHtml = buildA4ReportHtml(patient, labProfile, { withLetterhead: true });

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      <div className="sticky top-0 z-10 bg-slate-950 border-b border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-white">
            {labProfile.print_lab_name || labProfile.lab_name}
          </div>
          <div className="text-xs text-slate-400">
            {patient.title} {patient.patient_name} • {patient.reg_no}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              generateA4Report(patient, labProfile, {
                withLetterhead: true,
                downloadOnly: true,
              })
            }
            className="px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-600"
          >
            Download PDF
          </button>
          <button
            type="button"
            onClick={() =>
              generateA4Report(patient, labProfile, {
                withLetterhead: true,
                downloadOnly: false,
              })
            }
            className="px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-blue-700 hover:bg-blue-600"
          >
            Print Report
          </button>
        </div>
      </div>

      <iframe
        title={`Report ${patient.reg_no}`}
        srcDoc={reportHtml}
        className="w-full flex-1 bg-slate-200 border-0 min-h-[90vh]"
      />
    </div>
  );
}

export default function PublicReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
          Loading diagnostic report...
        </div>
      }
    >
      <PublicReportContent />
    </Suspense>
  );
}