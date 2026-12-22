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

function PublicReportContent() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || '').trim();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [patient, setPatient] = useState<PatientLabRecord | null>(null);
  const [labProfile, setLabProfile] = useState<LabBrandingConfig>({
    lab_name: 'DRN DIAGNOSTIC LABORATORY',
    print_lab_name: 'DRN DIAGNOSTIC LABORATORY',
    address: '',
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

        setPatient(row.payload as PatientLabRecord);

        if (row.lab_id) {
          const { data: labRow } = await supabase
            .from('labs')
            .select('*')
            .eq('id', row.lab_id)
            .maybeSingle();
          const { data: profRow } = await supabase
            .from('lab_profiles')
            .select('*')
            .eq('id', row.lab_id)
            .maybeSingle();
          const merged = { ...(profRow || {}), ...(labRow || {}) };
          if (merged.lab_name) {
            setLabProfile((prev) => ({
              ...prev,
              ...merged,
              print_lab_name: merged.print_lab_name || merged.lab_name,
            }));
          }
        }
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