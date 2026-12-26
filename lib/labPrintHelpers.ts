import { evaluateParameterFlag, TestParameter } from './testCatalog';

export interface LabBrandingConfig {
  lab_name: string;
  print_lab_name?: string;
  lab_name_font?: string;
  lab_name_color?: string;
  address?: string;
  phone?: string;
  email?: string;
  logo_url?: string;
  iso_logo_url?: string;
  timings_mon_sat?: string;
  timings_sunday?: string;
  tech_name?: string;
  tech_signature_url?: string;
  pathologist_name?: string;
  pathologist_signature_url?: string;
  microbiologist_name?: string;
  microbiologist_signature_url?: string;
  biochemist_name?: string;
  biochemist_signature_url?: string;
}

export interface BilledTestItem {
  id: string;
  code: string;
  name: string;
  department: string;
  price: number;
  sampleType: string;
  parameters: TestParameter[];
}

export interface PatientLabRecord {
  id: string;
  reg_no: string;
  visit_date: string;
  sample_collected_at?: string;
  report_generated_at?: string;
  title: string;
  patient_name: string;
  age: string;
  age_unit: string;
  gender: string;
  phone: string;
  address?: string;
  referring_doctor: string;
  doctor_commission_rate?: number;
  patient_type: 'Walk-In' | 'B2B';
  b2b_partner_id?: string;
  b2b_partner_name?: string;
  sample_status: 'Sample Collected' | 'In Processing' | 'Report Ready' | 'Dispatched';
  tests: BilledTestItem[];
  subtotal: number;
  discount: number;
  net_payable: number;
  paid_amount: number;
  balance_due: number;
  payment_mode: 'Cash' | 'UPI' | 'Card' | 'B2B Credit';
  payment_status: 'Paid' | 'Partial' | 'Pending / Credit';
  results: Record<string, string>;
  results_entered: boolean;
  is_cancelled?: boolean;
  cancel_reason?: string;
  created_at: string;
}

export interface ActiveSignatory {
  role: string;
  name: string;
  sig: string;
}

interface ReportRenderEntry {
  kind: 'dept' | 'panel' | 'param' | 'note' | 'spacer';
  html: string;
  weight: number;
}

function getActiveSignatories(lab: LabBrandingConfig): ActiveSignatory[] {
  const candidates: ActiveSignatory[] = [
    {
      role: 'LAB TECHNOLOGIST',
      name: (lab.tech_name || '').trim(),
      sig: (lab.tech_signature_url || '').trim(),
    },
    {
      role: 'CONSULTANT PATHOLOGIST',
      name: (lab.pathologist_name || '').trim(),
      sig: (lab.pathologist_signature_url || '').trim(),
    },
    {
      role: 'MICROBIOLOGIST',
      name: (lab.microbiologist_name || '').trim(),
      sig: (lab.microbiologist_signature_url || '').trim(),
    },
    {
      role: 'BIOCHEMIST',
      name: (lab.biochemist_name || '').trim(),
      sig: (lab.biochemist_signature_url || '').trim(),
    },
  ];

  const active = candidates.filter((s) => s.name.length > 0 || s.sig.length > 0);
  if (active.length > 0) return active;

  return [{ role: 'LAB TECHNOLOGIST', name: 'AUTHORIZED SIGNATORY', sig: '' }];
}

function escapeHtml(str: string | undefined | null): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function upperText(str: string | undefined | null): string {
  return escapeHtml((str || '').toUpperCase());
}

function evaluateReportFlag(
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
    const refText = String(param.referenceText || '').toLowerCase();
    const refCutoffMatch = refText.match(/1\s*[:/]\s*(\d+)/);
    const cutoff = refCutoffMatch ? Number(refCutoffMatch[1]) : 80;
    return denom >= cutoff ? 'POS' : 'N';
  }

  return evaluateParameterFlag(val, param, gender, age);
}

export function formatExactDayDateTime(isoOrDateStr?: string, fallbackDateStr?: string): string {
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  let dt: Date | null = null;

  if (isoOrDateStr) {
    const parsed = new Date(isoOrDateStr);
    if (!Number.isNaN(parsed.getTime())) {
      dt = parsed;
    }
  }

  if (!dt && fallbackDateStr) {
    const parts = fallbackDateStr.split('-');
    if (parts.length === 3) {
      const y = Number(parts[0]);
      const m = Number(parts[1]) - 1;
      const d = Number(parts[2]);
      const now = new Date();
      const constructed = new Date(y, m, d, now.getHours(), now.getMinutes());
      if (!Number.isNaN(constructed.getTime())) {
        dt = constructed;
      }
    }
  }

  if (!dt) {
    dt = new Date();
  }

  const dayName = days[dt.getDay()];
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  let hours = dt.getHours();
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  const hh = String(hours).padStart(2, '0');

  return `${dayName}, ${dd}-${mm}-${yyyy} ${hh}:${minutes} ${ampm}`;
}

function hexToRgbTuple(hex?: string): [number, number, number] {
  const clean = (hex || '#1e3a8a').replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [30, 58, 138];
}

function mapPdfFontFamily(fontStyle?: string): 'helvetica' | 'times' | 'courier' {
  const lower = (fontStyle || '').toLowerCase();
  if (lower.includes('georgia') || lower.includes('times') || lower.includes('serif')) {
    return 'times';
  }
  if (lower.includes('courier') || lower.includes('mono')) {
    return 'courier';
  }
  return 'helvetica';
}

function buildBarcodeDataUrl(textValue: string): string {
  const clean = (textValue || 'DRN-LAB').toUpperCase();
  if (typeof window === 'undefined') return '';

  const patterns: number[][] = [];
  let totalUnits = 8;
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    const pat = [
      (code % 2) + 1,
      ((code >> 1) % 2) + 1,
      ((code >> 2) % 2) + 1,
      ((code >> 3) % 2) + 1,
    ];
    patterns.push(pat);
    totalUnits += pat.reduce((a, b) => a + b, 0) + 2;
  }

  const unitPx = 3;
  const width = totalUnits * unitPx;
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#000000';
  let cursorX = 4 * unitPx;
  patterns.forEach((pat) => {
    pat.forEach((w, idx) => {
      const barW = w * unitPx;
      if (idx % 2 === 0) {
        ctx.fillRect(cursorX, 4, barW, height - 8);
      }
      cursorX += barW;
    });
    cursorX += 2 * unitPx;
  });

  return canvas.toDataURL('image/png');
}

function buildInlineBarcodeHtml(textValue: string): string {
  const clean = (textValue || 'DRN-LAB').toUpperCase();
  const dataUrl = buildBarcodeDataUrl(clean);
  if (dataUrl) {
    return `
      <div style="display:inline-block;text-align:center;margin-top:3px;background:#ffffff;">
        <img src="${dataUrl}" alt="${escapeHtml(clean)}" style="display:block;margin:0 auto;height:20px;max-width:110px;object-fit:contain;" />
        <div style="font-size:8.5px;font-weight:800;letter-spacing:0.4px;color:#000000;margin-top:1px;">${escapeHtml(clean)}</div>
      </div>
    `;
  }

  return `<div style="font-size:8.5px;font-weight:800;color:#000000;margin-top:3px;">${escapeHtml(clean)}</div>`;
}

function buildQrDataUrl(payload: string, size = 148): string {
  if (typeof window === 'undefined') return '';
  const cells = 21;
  const cellSize = Math.max(4, Math.floor(size / cells));
  const pad = cellSize * 2;
  const totalPx = cells * cellSize + pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = totalPx;
  canvas.height = totalPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, totalPx, totalPx);

  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinderCell = (r: number, c: number) => {
    const inTopLeft = r < 7 && c < 7;
    const inTopRight = r < 7 && c >= cells - 7;
    const inBottomLeft = r >= cells - 7 && c < 7;
    if (!inTopLeft && !inTopRight && !inBottomLeft) return false;
    const lr = inTopLeft ? r : inTopRight ? r : r - (cells - 7);
    const lc = inTopLeft ? c : inTopRight ? c - (cells - 7) : c;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  ctx.fillStyle = '#000000';
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      let dark = false;
      if (isFinderCell(r, c)) {
        dark = true;
      } else {
        const mix = (hash ^ Math.imul(r * 31 + c * 17, 2654435761)) >>> 0;
        dark = mix % 3 === 0;
      }
      if (dark) {
        ctx.fillRect(pad + c * cellSize, pad + r * cellSize, cellSize, cellSize);
      }
    }
  }

  return canvas.toDataURL('image/png');
}

function buildInlineQrHtml(payload: string, size = 48): string {
  const dataUrl = buildQrDataUrl(payload, 148);
  if (dataUrl) {
    return `
      <img src="${dataUrl}" alt="Verification QR" style="display:block;margin:0 auto;width:${size}px;height:${size}px;border:1.5px solid #000000;background:#ffffff;object-fit:contain;" />
    `;
  }
  return `<div style="width:${size}px;height:${size}px;border:1.5px solid #000000;margin:0 auto;background:#ffffff;"></div>`;
}

async function loadImageAsDataUrl(url?: string): Promise<string> {
  if (!url || typeof window === 'undefined') return '';
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return '';
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

function getTestClinicalNoteText(test: BilledTestItem): string {
  const nameLower = `${test.code} ${test.name}`.toLowerCase();
  if (nameLower.includes('tft') || nameLower.includes('thyroid') || nameLower.includes('tsh')) {
    return 'Interpretation / Note: TSH is the primary screening marker for thyroid dysfunction. Elevated TSH with low Free/Total T4 indicates primary hypothyroidism; suppressed TSH with elevated T3/T4 indicates hyperthyroidism. Correlate clinically and review medications or biotin intake.';
  }
  if (
    nameLower.includes('kft') ||
    nameLower.includes('rft') ||
    nameLower.includes('renal') ||
    nameLower.includes('kidney') ||
    nameLower.includes('creatinine') ||
    nameLower.includes('urea')
  ) {
    return 'Note: Serum creatinine and blood urea rise in impaired glomerular filtration. Serum creatinine is less affected by dietary protein and hydration than urea, making it a more specific indicator of renal function. Correlate with eGFR, urine routine, and clinical status.';
  }
  if (
    nameLower.includes('lft') ||
    nameLower.includes('liver') ||
    nameLower.includes('hepatic') ||
    nameLower.includes('bilirubin')
  ) {
    return 'Interpretation / Note: Elevated SGOT (AST) and SGPT (ALT) suggest hepatocellular injury, whereas elevation of Alkaline Phosphatase (ALP) and GGT with bilirubin points toward cholestasis or biliary obstruction. Correlate with viral hepatitis markers, ultrasound, and clinical history.';
  }
  if (nameLower.includes('lipid')) {
    return 'Interpretation / Note: Desirable Total Cholesterol <200 mg/dL, Triglycerides <150 mg/dL, LDL <100 mg/dL, and HDL >40 mg/dL (Male) / >50 mg/dL (Female). Non-fasting samples may mildly elevate triglycerides. Interpret alongside age, BP, diabetes, and clinical risk.';
  }
  if (nameLower.includes('hba1c') || nameLower.includes('glycosylated')) {
    return 'Interpretation: Normal <5.7% | Prediabetes 5.7% – 6.4% | Diabetes >=6.5%. HbA1c reflects average blood glucose over the preceding 8–12 weeks. Hemoglobinopathies, recent transfusion, or severe anemia may affect accuracy.';
  }
  if (nameLower.includes('hiv')) {
    return 'Comments: A non-reactive result does not exclude recent exposure during the serological window period (typically 2–8 weeks, up to 3 months). Repeat testing after 4–6 weeks is advised if recent exposure is suspected; reactive screening requires confirmatory testing.';
  }
  if (nameLower.includes('hbsag') || nameLower.includes('hepatitis b')) {
    return 'Comments: HBsAg is the earliest serological marker of Hepatitis B virus infection. Correlate with clinical signs, liver function tests, anti-HBc, or HBV DNA PCR when clinically indicated.';
  }
  if (nameLower.includes('hcv') || nameLower.includes('hepatitis c')) {
    return 'Comments: Anti-HCV screening detects antibodies against Hepatitis C virus; antibodies may remain undetectable during the window period. Reactive results should be confirmed by HCV RNA PCR.';
  }
  if (nameLower.includes('dengue')) {
    return 'Interpretation / Note: Dengue NS1 antigen is detectable in early fever (Days 1–5). Dengue IgM appears around Day 4–5, while IgG rises later or in secondary infection. Correlate with platelet count, hematocrit, and clinical warning signs.';
  }
  if (nameLower.includes('crp') || nameLower.includes('c-reactive')) {
    return 'Note: C-Reactive Protein (CRP) is an acute-phase protein that rises rapidly with acute inflammation, bacterial infection, or tissue injury and falls as inflammation resolves. Interpret alongside clinical presentation and blood counts.';
  }
  return '';
}

function getTestClinicalNoteHtml(test: BilledTestItem): string {
  const noteText = getTestClinicalNoteText(test);
  if (!noteText) return '';
  return `
    <div style="margin-top:5px;margin-bottom:8px;padding:6px 9px;background:#f8fafc;border-left:3px solid #000000;font-size:11px;line-height:1.42;color:#0f172a;">
      ${escapeHtml(noteText)}
    </div>
  `;
}

function triggerHtmlDownload(htmlContent: string, filename: string) {
  if (typeof window === 'undefined') return;
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function loadJsPdfConstructor(): Promise<any | null> {
  if (typeof window === 'undefined') return null;
  if ((window as any).jspdf?.jsPDF) return (window as any).jspdf.jsPDF;
  if ((window as any).jsPDF) return (window as any).jsPDF;

  return new Promise((resolve) => {
    const existing = document.getElementById('drn-jspdf-script') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () =>
        resolve((window as any).jspdf?.jsPDF || (window as any).jsPDF || null)
      );
      existing.addEventListener('error', () => resolve(null));
      return;
    }

    const script = document.createElement('script');
    script.id = 'drn-jspdf-script';
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    script.async = true;
    script.onload = () =>
      resolve((window as any).jspdf?.jsPDF || (window as any).jsPDF || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
}

async function buildDirectPdfBlob(
  patient: PatientLabRecord,
  lab: LabBrandingConfig,
  withLetterhead: boolean,
  previousResults?: Record<string, string>
): Promise<Blob | null> {
  if (typeof window === 'undefined') return null;
  const JsPdfCtor = await loadJsPdfConstructor();
  if (!JsPdfCtor) return null;

  try {
    const doc = new JsPdfCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = 210;
    const pageH = 297;
    const marginX = 10;
    const contentW = pageW - marginX * 2;
    const ageNum = Number(patient.age) || undefined;
    const safeTests = Array.isArray(patient.tests) ? patient.tests : [];

    const labTitle = String(
      lab.print_lab_name || lab.lab_name || 'DRN DIAGNOSTIC LABORATORY'
    ).toUpperCase();
    const labAddr = String(lab.address || '').toUpperCase();
    const mobileText = String(lab.phone || '9845980908').toUpperCase();
    const monSatText = String(lab.timings_mon_sat || '7:30 AM - 8:30 PM').toUpperCase();
    const sunText = String(lab.timings_sunday || '8:00 AM - 1:00 PM').toUpperCase();
    const [titleR, titleG, titleB] = hexToRgbTuple(lab.lab_name_color);
    const pdfTitleFont = mapPdfFontFamily(lab.lab_name_font);

    const activeSignatories = getActiveSignatories(lab);
    const [logoDataUrl, ...sigDataUrls] = await Promise.all([
      withLetterhead ? loadImageAsDataUrl(lab.logo_url) : Promise.resolve(''),
      ...activeSignatories.map((s) => (s.sig ? loadImageAsDataUrl(s.sig) : Promise.resolve(''))),
    ]);

    const sampleCollectionDateTime = formatExactDayDateTime(
      patient.sample_collected_at || patient.created_at,
      patient.visit_date
    );
    const reportDateTime = formatExactDayDateTime(
      patient.report_generated_at || new Date().toISOString(),
      patient.visit_date
    );

    const qrDataUrl = buildQrDataUrl(
      `REG:${patient.reg_no}|NAME:${patient.title} ${patient.patient_name}|DATE:${patient.visit_date}`,
      120
    );
    const barcodeDataUrl = buildBarcodeDataUrl(patient.reg_no);

    type PdfItem =
      | { type: 'dept'; text: string }
      | { type: 'panel'; text: string }
      | {
          type: 'param';
          name: string;
          val: string;
          flag: string;
          isAbnormal: boolean;
          unit: string;
          ref: string;
          prev?: string;
        }
      | { type: 'note'; text: string };

    const items: PdfItem[] = [];
    const deptGroups: Record<string, BilledTestItem[]> = {};
    safeTests.forEach((t) => {
      const dept = t.department || 'GENERAL DIAGNOSTICS';
      if (!deptGroups[dept]) deptGroups[dept] = [];
      deptGroups[dept].push(t);
    });

    Object.entries(deptGroups).forEach(([deptName, tests]) => {
      items.push({ type: 'dept', text: `DEPARTMENT OF ${deptName.toUpperCase()}` });
      tests.forEach((test) => {
        const safeParams = Array.isArray(test.parameters) ? test.parameters : [];
        if (safeParams.length > 1) {
          items.push({ type: 'panel', text: test.name.toUpperCase() });
        }
        safeParams.forEach((param) => {
          const rawVal = String(patient.results?.[param.id] ?? '').trim();
          const flag = evaluateReportFlag(rawVal, param, patient.gender, ageNum);
          const isAbn = Boolean(rawVal) && flag !== 'N';
          const flagLabel = !isAbn
            ? ''
            : flag === 'POS'
            ? 'POS'
            : flag === 'L' || flag === 'CRIT_L'
            ? 'L'
            : 'H';
          items.push({
            type: 'param',
            name: param.name.toUpperCase(),
            val: (rawVal || 'PENDING').toUpperCase(),
            flag: flagLabel,
            isAbnormal: isAbn,
            unit: param.unit || '',
            ref: param.referenceText || '',
            prev: previousResults?.[param.id]
              ? `PREV: ${String(previousResults[param.id]).toUpperCase()}`
              : undefined,
          });
        });
        const noteTxt = getTestClinicalNoteText(test);
        if (noteTxt) {
          items.push({ type: 'note', text: noteTxt });
        }
      });
    });

    const drawPageHeaderAndFooter = (pageNum: number, totalPagesCount: number) => {
      let y = 8;
      if (withLetterhead) {
        if (logoDataUrl) {
          try {
            doc.addImage(logoDataUrl, marginX, y, 13, 13);
          } catch {
            // Ignore
          }
        }
        const textStartX = logoDataUrl ? marginX + 15 : marginX;
        doc.setFont(pdfTitleFont, 'bold');
        doc.setFontSize(15);
        doc.setTextColor(titleR, titleG, titleB);
        doc.text(labTitle, textStartX, y + 5);

        if (labAddr) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.5);
          doc.setTextColor(0, 0, 0);
          doc.text(labAddr, textStartX, y + 10.5);
        }

        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.5);
        doc.line(marginX, y + 15, pageW - marginX, y + 15);
        y += 18;
      } else {
        y = 50.8;
      }

      const boxH = 22.5;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.35);
      doc.rect(marginX, y, contentW, boxH, 'FD');

      const qrZoneW = 28;
      const textMaxW = contentW - qrZoneW - 6;

      const drawLabeledValue = (
        label: string,
        value: string,
        x: number,
        baselineY: number,
        maxRightX: number
      ) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.setTextColor(0, 0, 0);
        doc.text(label, x, baselineY);
        const labelW = doc.getTextWidth(label);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        doc.setTextColor(30, 41, 59);
        const availW = Math.max(12, maxRightX - (x + labelW + 1.5));
        const clipped = doc.splitTextToSize(value, availW)[0] || '';
        doc.text(clipped, x + labelW + 1.5, baselineY);
      };

      const col1X = marginX + 2.5;
      const col2X = marginX + 76;
      const col1EndX = col2X - 2;
      const col2EndX = marginX + textMaxW;

      drawLabeledValue(
        'PATIENT:',
        `${patient.title} ${patient.patient_name}`.toUpperCase(),
        col1X,
        y + 5.8,
        col1EndX
      );
      drawLabeledValue('REG / LAB ID:', `${patient.reg_no}`.toUpperCase(), col2X, y + 5.8, col2EndX);

      drawLabeledValue(
        'AGE / SEX:',
        `${patient.age} ${patient.age_unit} / ${patient.gender}`.toUpperCase(),
        col1X,
        y + 11.8,
        col1EndX
      );
      drawLabeledValue(
        'COLLECTED:',
        `${sampleCollectionDateTime}`.toUpperCase(),
        col2X,
        y + 11.8,
        col2EndX
      );

      drawLabeledValue(
        'REF. BY:',
        `${patient.referring_doctor || 'SELF'}`.toUpperCase(),
        col1X,
        y + 17.8,
        col1EndX
      );
      drawLabeledValue('REPORTED:', `${reportDateTime}`.toUpperCase(), col2X, y + 17.8, col2EndX);

      const qrX = pageW - marginX - 23.5;
      if (qrDataUrl) {
        try {
          doc.addImage(qrDataUrl, 'PNG', qrX, y + 1.8, 12.5, 12.5);
        } catch {
          // Ignore
        }
      }
      if (barcodeDataUrl) {
        try {
          doc.addImage(barcodeDataUrl, 'PNG', pageW - marginX - 27.5, y + 15.3, 25.5, 5.2);
        } catch {
          // Ignore
        }
      }

      y += boxH + 3;

      doc.setFillColor(226, 232, 240);
      doc.rect(marginX, y, contentW, 6.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      doc.text('TEST / PARAMETER', marginX + 2, y + 4.5);
      doc.text('RESULT', marginX + 74, y + 4.5);
      doc.text('FLAG', marginX + 108, y + 4.5);
      doc.text('UNIT', marginX + 122, y + 4.5);
      doc.text('REFERENCE INTERVAL', marginX + 146, y + 4.5);

      const footerY = pageH - 16;
      if (withLetterhead) {
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(148, 163, 184);
        doc.rect(marginX, footerY, contentW, 9.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(29, 78, 216);
        doc.text(`MOBILE: ${mobileText}`, marginX + 3, footerY + 6.3);

        doc.setFontSize(8.5);
        doc.setTextColor(0, 0, 0);
        doc.text(
          `MON-SAT: ${monSatText} | SUN: ${sunText} (${pageNum}/${totalPagesCount})`,
          pageW - marginX - 3,
          footerY + 6,
          { align: 'right' }
        );
      } else {
        doc.setDrawColor(0, 0, 0);
        doc.line(marginX, footerY, pageW - marginX, footerY);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        doc.text(`${labTitle} • ${reportDateTime}`, marginX, footerY + 4.8);
        doc.text(`PAGE ${pageNum} OF ${totalPagesCount}`, pageW - marginX, footerY + 4.8, {
          align: 'right',
        });
      }

      return y + 9.2;
    };

    const bottomLimitY = pageH - 25.4;
    let simPage = 1;
    let simY = drawPageHeaderAndFooter(1, 1);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const h =
        it.type === 'dept'
          ? 8.2
          : it.type === 'panel'
          ? 7.2
          : it.type === 'note'
          ? 12.5
          : it.prev
          ? 9.8
          : 6.9;
      const keepWithNext = it.type === 'dept' || it.type === 'panel' ? 6.9 : 0;
      if (simY + h + keepWithNext > bottomLimitY) {
        simPage++;
        simY = (withLetterhead ? 50.5 : 84.5) + h;
      } else {
        simY += h;
      }
    }
    const totalPages = simPage;

    let currentPage = 1;
    let y = drawPageHeaderAndFooter(1, totalPages);

    const startNewPage = () => {
      doc.addPage();
      currentPage++;
      y = drawPageHeaderAndFooter(currentPage, totalPages);
    };

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type === 'dept') {
        if (y + 15.1 > bottomLimitY) startNewPage();
        doc.setFillColor(203, 213, 225);
        doc.rect(marginX, y, contentW, 6.6, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(0, 0, 0);
        doc.text(it.text, marginX + 2.5, y + 4.4);
        y += 8.2;
      } else if (it.type === 'panel') {
        if (y + 14.1 > bottomLimitY) startNewPage();
        doc.setFillColor(226, 232, 240);
        doc.rect(marginX, y, contentW, 6.0, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.3);
        doc.setTextColor(0, 0, 0);
        doc.text(it.text, marginX + 3, y + 4.1);
        y += 7.2;
      } else if (it.type === 'param') {
        const rowH = it.prev ? 9.8 : 6.9;
        if (y + rowH > bottomLimitY) startNewPage();

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(0, 0, 0);
        const nameLines = doc.splitTextToSize(it.name, 69);
        doc.text(nameLines[0] || '', marginX + 2, y + 4.6);

        if (it.isAbnormal) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10.8);
          doc.setTextColor(0, 0, 0);
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.5);
          doc.setTextColor(30, 41, 59);
        }
        doc.text(it.val, marginX + 74, y + 4.6);

        if (it.prev) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.8);
          doc.setTextColor(71, 85, 105);
          doc.text(it.prev, marginX + 74, y + 8.3);
        }

        if (it.flag) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10.2);
          doc.setTextColor(0, 0, 0);
          doc.text(it.flag, marginX + 109, y + 4.6);
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 41, 59);
        doc.text(it.unit, marginX + 122, y + 4.6);
        const refLines = doc.splitTextToSize(it.ref, 43);
        doc.text(refLines[0] || '', marginX + 146, y + 4.6);

        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.2);
        doc.line(marginX, y + rowH - 0.5, pageW - marginX, y + rowH - 0.5);
        y += rowH;
      } else if (it.type === 'note') {
        const wrappedNote = doc.splitTextToSize(it.text, contentW - 6);
        const noteH = wrappedNote.length * 4 + 4;
        if (y + noteH > bottomLimitY) startNewPage();
        doc.setFillColor(248, 250, 252);
        doc.rect(marginX, y + 0.5, contentW, noteH, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 41, 59);
        doc.text(wrappedNote, marginX + 3, y + 4.2);
        y += noteH + 3.2;
      }
    }

    const neededEndSpace = 48;
    if (y + neededEndSpace > pageH - 18) {
      startNewPage();
    }
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 0, 0);
    doc.text('- END OF REPORT -', pageW / 2, y + 2, { align: 'center' });

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.5);
    doc.line(marginX, y + 5, pageW - marginX, y + 5);

    const sigAnchorY = y + 32;
    const slotW = contentW / activeSignatories.length;
    activeSignatories.forEach((s, idx) => {
      const centerX = marginX + slotW * idx + slotW / 2;
      const lineW = Math.min(66, slotW - 14);
      const img = sigDataUrls[idx];
      if (img) {
        try {
          doc.addImage(img, centerX - 18, sigAnchorY - 17, 36, 15);
        } catch {
          // Ignore
        }
      }
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.35);
      doc.line(centerX - lineW / 2, sigAnchorY, centerX + lineW / 2, sigAnchorY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(0, 0, 0);
      doc.text((s.name || 'AUTHORIZED SIGNATORY').toUpperCase(), centerX, sigAnchorY + 4.2, {
        align: 'center',
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      doc.text(s.role, centerX, sigAnchorY + 8.3, { align: 'center' });
    });

    return doc.output('blob');
  } catch {
    return null;
  }
}

function buildLetterheadHeaderHtml(lab: LabBrandingConfig, withLetterhead: boolean): string {
  if (!withLetterhead) {
    return `<div style="height:2in;width:100%;display:block;"></div>`;
  }

  const displayName = upperText(
    lab.print_lab_name || lab.lab_name || 'DRN DIAGNOSTIC LABORATORY'
  );
  const chosenFont = lab.lab_name_font || 'Arial, Helvetica, sans-serif';
  const chosenColor = lab.lab_name_color || '#1e3a8a';

  const logoHtml = lab.logo_url
    ? `<img src="${lab.logo_url}" alt="Lab Logo" style="height:46px;width:46px;object-fit:contain;margin-right:10px;flex-shrink:0;" />`
    : '';

  const isoHtml = lab.iso_logo_url
    ? `<img src="${lab.iso_logo_url}" alt="ISO / Certificate Logo" style="height:40px;max-width:72px;object-fit:contain;margin-left:8px;flex-shrink:0;" />`
    : '';

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:2px solid #000000;padding-bottom:5px;margin-bottom:6px;background:#ffffff;width:100%;">
      <div style="display:flex;align-items:center;min-width:0;flex:1;">
        ${logoHtml}
        <div style="min-width:0;">
          <div style="font-family:${chosenFont};font-size:20px;font-weight:900;letter-spacing:0.4px;line-height:1.15;color:${chosenColor};">
            ${displayName}
          </div>
          <div style="font-size:10.5px;font-weight:800;color:#000000;margin-top:2px;line-height:1.25;">
            ${upperText(lab.address || '')}
          </div>
        </div>
      </div>
      ${isoHtml ? `<div style="text-align:right;flex-shrink:0;">${isoHtml}</div>` : ''}
    </div>
  `;
}

function buildPageFooterHtml(
  lab: LabBrandingConfig,
  patient: PatientLabRecord,
  withLetterhead: boolean,
  pageIndex: number,
  totalPages: number
): string {
  const mobileText = upperText(lab.phone || '9845980908');
  const monSatText = upperText(lab.timings_mon_sat || '7:30 AM – 8:30 PM');
  const sunText = upperText(lab.timings_sunday || '8:00 AM – 1:00 PM');
  const reportStamp = upperText(
    formatExactDayDateTime(
      patient.report_generated_at || new Date().toISOString(),
      patient.visit_date
    )
  );

  if (!withLetterhead) {
    return `
      <div style="width:100%;border-top:1px solid #000000;padding-top:5px;font-size:11px;font-weight:700;color:#334155;display:flex;justify-content:space-between;background:#ffffff;">
        <span>${upperText(lab.print_lab_name || lab.lab_name)} • ${reportStamp}</span>
        <span>PAGE ${pageIndex + 1} OF ${totalPages}</span>
      </div>
    `;
  }

  return `
    <div style="width:100%;min-height:40px;background:#f1f5f9;border:1px solid #cbd5e1;border-top:2px solid #000000;color:#000000;border-radius:6px;padding:4px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-weight:800;">
      <div style="white-space:nowrap;font-size:18px;font-weight:900;line-height:1.1;">
        MOBILE: <span style="color:#1d4ed8;">${mobileText}</span>
      </div>
      <div style="text-align:right;line-height:1.25;font-size:10.5px;">
        <span>MON - SAT: <span style="color:#000000;">${monSatText}</span> &nbsp;|&nbsp; SUNDAY: <span style="color:#15803d;">${sunText}</span></span>
        <span style="margin-left:10px;color:#334155;">(${pageIndex + 1}/${totalPages})</span>
      </div>
    </div>
  `;
}

export function buildA4ReportHtml(
  patient: PatientLabRecord,
  lab: LabBrandingConfig,
  options: { withLetterhead: boolean; previousResults?: Record<string, string> }
): string {
  const { withLetterhead, previousResults } = options;
  const ageNum = Number(patient.age) || undefined;
  const safeTests = Array.isArray(patient.tests) ? patient.tests : [];

  const sampleCollectionExact = upperText(
    formatExactDayDateTime(
      patient.sample_collected_at || patient.created_at,
      patient.visit_date
    )
  );
  const reportDateExact = upperText(
    formatExactDayDateTime(
      patient.report_generated_at || new Date().toISOString(),
      patient.visit_date
    )
  );

  const qrPayload = `REG:${patient.reg_no}|NAME:${patient.title} ${patient.patient_name}|DATE:${patient.visit_date}|LAB:${lab.print_lab_name || lab.lab_name}`;
  const qrHtml = buildInlineQrHtml(qrPayload, 48);
  const barcodeHtml = buildInlineBarcodeHtml(patient.reg_no);

  const deptGroups: Record<string, BilledTestItem[]> = {};
  safeTests.forEach((t) => {
    const dept = t.department || 'GENERAL DIAGNOSTICS';
    if (!deptGroups[dept]) deptGroups[dept] = [];
    deptGroups[dept].push(t);
  });

  const entries: ReportRenderEntry[] = [];
  Object.entries(deptGroups).forEach(([deptName, tests], deptIdx) => {
    entries.push({
      kind: 'dept',
      weight: deptIdx === 0 ? 1.25 : 1.65,
      html: `
        <div style="margin-top:${deptIdx === 0 ? '4px' : '12px'};margin-bottom:5px;background:#cbd5e1;color:#000000;font-weight:800;font-size:12.5px;padding:5.5px 8px;border-left:4px solid #000000;text-transform:uppercase;">
          DEPARTMENT OF ${upperText(deptName)}
        </div>
      `,
    });

    tests.forEach((test, testIdx) => {
      const testNoteHtml = getTestClinicalNoteHtml(test);
      const safeParams = Array.isArray(test.parameters) ? test.parameters : [];

      if (safeParams.length > 1) {
        entries.push({
          kind: 'panel',
          weight: testIdx === 0 ? 1.15 : 1.5,
          html: `
            <div style="margin-top:${testIdx === 0 ? '3px' : '10px'};margin-bottom:3px;padding:4.5px 8px;font-weight:800;font-size:12px;color:#000000;background:#e2e8f0;border-bottom:1px solid #475569;">
              ${upperText(test.name)}
            </div>
          `,
        });
      } else if (testIdx > 0) {
        entries.push({
          kind: 'spacer',
          weight: 0.35,
          html: `<div style="height:4px;"></div>`,
        });
      }

      safeParams.forEach((param) => {
        const val = patient.results?.[param.id] ?? '';
        const flag = evaluateReportFlag(val, param, patient.gender, ageNum);
        const isAbnormal = Boolean(val) && flag !== 'N';
        const flagLabel = !isAbnormal
          ? ''
          : flag === 'POS'
          ? 'POS'
          : flag === 'L' || flag === 'CRIT_L'
          ? 'L'
          : 'H';

        const prevVal = previousResults?.[param.id];
        const prevBadge = prevVal
          ? `<span style="display:block;font-size:9.5px;color:#475569;font-weight:400;margin-top:1px;">PREV: ${upperText(prevVal)}</span>`
          : '';

        const resultFontSize = isAbnormal ? '13.5px' : '12px';
        const resultFontWeight = isAbnormal ? '900' : '400';
        const resultColor = isAbnormal ? '#000000' : '#1e293b';

        entries.push({
          kind: 'param',
          weight: prevVal ? 1.55 : 1.22,
          html: `
            <div style="display:flex;align-items:baseline;justify-content:space-between;gap:6px;padding:6.5px 8px;border-bottom:1px solid #e2e8f0;font-size:12px;line-height:1.45;">
              <div style="width:36%;padding-left:${safeParams.length > 1 ? '10px' : '0px'};font-weight:500;color:#000000;word-break:break-word;">
                ${upperText(param.name)}
              </div>
              <div style="width:18%;font-size:${resultFontSize};font-weight:${resultFontWeight};color:${resultColor};word-break:break-word;">
                ${upperText(val || 'PENDING')}
                ${prevBadge}
              </div>
              <div style="width:9%;font-size:12.5px;font-weight:900;color:#000000;text-align:center;">
                ${flagLabel}
              </div>
              <div style="width:14%;font-size:12px;font-weight:400;color:#1e293b;">
                ${escapeHtml(param.unit)}
              </div>
              <div style="width:23%;font-size:12px;font-weight:400;color:#1e293b;word-break:break-word;">
                ${escapeHtml(param.referenceText)}
              </div>
            </div>
          `,
        });
      });

      if (testNoteHtml) {
        entries.push({
          kind: 'note',
          weight: 2.0,
          html: testNoteHtml,
        });
      }
    });
  });

  const MAX_PAGE_WEIGHT = 23.5;
  const pages: ReportRenderEntry[][] = [];
  let currentPage: ReportRenderEntry[] = [];
  let currentWeight = 0;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const nextEntry = entries[i + 1];
    const keepWithNext =
      (entry.kind === 'dept' || entry.kind === 'panel') && nextEntry
        ? nextEntry.weight
        : 0;

    if (
      currentPage.length > 0 &&
      currentWeight + entry.weight + keepWithNext > MAX_PAGE_WEIGHT
    ) {
      pages.push(currentPage);
      currentPage = [];
      currentWeight = 0;
    }
    currentPage.push(entry);
    currentWeight += entry.weight;
  }
  if (currentPage.length > 0) {
    pages.push(currentPage);
  }
  while (
    pages.length > 1 &&
    pages[pages.length - 1].every((e) => e.kind === 'spacer')
  ) {
    pages.pop();
  }
  if (pages.length === 0) {
    pages.push([]);
  }

  const signatories = getActiveSignatories(lab);

  const sigColumnsHtml = signatories
    .map(
      (s) => `
      <div style="text-align:center;min-width:140px;background:transparent;">
        ${
          s.sig
            ? `<div style="height:38px;display:flex;align-items:flex-end;justify-content:center;background:transparent;margin-bottom:3px;">
                <img src="${s.sig}" alt="${upperText(s.role)}" style="max-height:36px;max-width:130px;object-fit:contain;background:transparent;" />
              </div>`
            : `<div style="height:38px;"></div>`
        }
        <div style="border-top:1px solid #000000;padding-top:3px;font-size:11px;font-weight:800;color:#000000;">
          ${upperText(s.name || 'AUTHORIZED SIGNATORY')}
        </div>
        <div style="font-size:10px;font-weight:600;color:#334155;">${upperText(s.role)}</div>
      </div>
    `
    )
    .join('');

  const patientDetailsBoxHtml = `
    <div style="border:1.5px solid #000000;border-radius:6px;padding:6px 10px;display:flex;justify-content:space-between;align-items:center;background:#f8fafc;gap:8px;width:100%;margin-bottom:6px;">
      <table style="width:78%;font-size:12px;line-height:1.5;border-collapse:collapse;color:#000000;">
        <tr>
          <td style="padding:2px 6px;white-space:nowrap;"><strong style="font-size:12px;font-weight:900;color:#000000;">PATIENT NAME:</strong> <span style="font-size:12px;font-weight:500;color:#1e293b;">${upperText(patient.title)} ${upperText(patient.patient_name)}</span></td>
          <td style="padding:2px 6px;white-space:nowrap;"><strong style="font-size:12px;font-weight:900;color:#000000;">REG / LAB ID:</strong> <span style="font-size:12px;font-weight:500;color:#1e293b;">${upperText(patient.reg_no)}</span></td>
        </tr>
        <tr>
          <td style="padding:2px 6px;white-space:nowrap;"><strong style="font-size:12px;font-weight:900;color:#000000;">AGE / GENDER:</strong> <span style="font-size:12px;font-weight:500;color:#1e293b;">${upperText(patient.age)} ${upperText(patient.age_unit)} / ${upperText(patient.gender)}</span></td>
          <td style="padding:2px 6px;white-space:nowrap;"><strong style="font-size:12px;font-weight:900;color:#000000;">SAMPLE COLLECTION DATE:</strong> <span style="font-size:12px;font-weight:500;color:#1e293b;">${sampleCollectionExact}</span></td>
        </tr>
        <tr>
          <td style="padding:2px 6px;white-space:nowrap;"><strong style="font-size:12px;font-weight:900;color:#000000;">REFERRED BY:</strong> <span style="font-size:12px;font-weight:500;color:#1e293b;">${upperText(patient.referring_doctor || 'SELF')}</span></td>
          <td style="padding:2px 6px;white-space:nowrap;"><strong style="font-size:12px;font-weight:900;color:#000000;">REPORT DATE:</strong> <span style="font-size:12px;font-weight:500;color:#1e293b;">${reportDateExact}</span></td>
        </tr>
        ${
          patient.patient_type === 'B2B' && patient.b2b_partner_name
            ? `<tr><td colspan="2" style="padding:2px 6px;white-space:nowrap;"><strong style="font-size:12px;font-weight:900;color:#000000;">B2B PARTNER:</strong> <span style="font-size:12px;font-weight:500;color:#1e293b;">${upperText(patient.b2b_partner_name)}</span></td></tr>`
            : ''
        }
      </table>
      <div style="text-align:center;flex-shrink:0;width:110px;">
        ${qrHtml}
        ${barcodeHtml}
      </div>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;font-size:11.5px;font-weight:800;color:#000000;background:#e2e8f0;border-top:1.5px solid #000000;border-bottom:1.5px solid #000000;margin-bottom:4px;">
      <div style="width:36%;">TEST / PARAMETER</div>
      <div style="width:18%;">RESULT</div>
      <div style="width:9%;text-align:center;">FLAG</div>
      <div style="width:14%;">UNIT</div>
      <div style="width:23%;">REFERENCE INTERVAL</div>
    </div>
  `;

  const topHeaderHtml = buildLetterheadHeaderHtml(lab, withLetterhead);
  const totalPages = pages.length;

  const pagesHtml = pages
    .map((pageEntries, pIdx) => {
      const isLastPage = pIdx === totalPages - 1;
      const pageBreakStyle =
        pIdx < totalPages - 1 ? 'page-break-after:always;break-after:page;' : '';

      const endBlockHtml = isLastPage
        ? `
          <div class="report-end-block">
            <div style="text-align:center;font-weight:800;font-size:11px;letter-spacing:1px;color:#000000;margin:0 0 8px 0;">
              - END OF REPORT -
            </div>
            <div class="sig-row">
              ${sigColumnsHtml}
            </div>
          </div>
        `
        : '';

      const footerHtml = buildPageFooterHtml(lab, patient, withLetterhead, pIdx, totalPages);

      return `
        <div class="a4-page" style="${pageBreakStyle}">
          <div class="page-body">
            ${topHeaderHtml}
            ${patientDetailsBoxHtml}
            <div class="page-rows">
              ${pageEntries.map((e) => e.html).join('')}
            </div>
            ${endBlockHtml}
          </div>
          <div class="page-footer-gap"></div>
          <div class="page-footer">
            ${footerHtml}
          </div>
        </div>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>REPORT_${upperText(patient.reg_no)}_${upperText(patient.patient_name)}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #000000;
      background: #cbd5e1;
      margin: 0;
      padding: 14px 0;
    }
    .pages-wrap {
      width: 210mm;
      margin: 0 auto;
    }
    .a4-page {
      width: 210mm;
      height: 297mm;
      background: #ffffff;
      padding: 7mm 10mm 7mm 10mm;
      margin: 0 auto 14px auto;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 6px 24px rgba(0,0,0,0.16);
      overflow: hidden;
    }
    .page-body {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .page-rows {
      flex: 0 0 auto;
    }
    .report-end-block {
      margin-top: 10px;
      border-top: 1.5px solid #000000;
      padding-top: 8px;
    }
    .sig-row {
      display: flex;
      justify-content: space-around;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
      margin-top: 42px;
      background: #ffffff;
    }
    .page-footer-gap {
      height: 1in;
      flex: 0 0 auto;
    }
    .page-footer {
      flex: 0 0 auto;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .pages-wrap { width: 100%; }
      .a4-page {
        width: 210mm;
        height: 297mm;
        margin: 0;
        box-shadow: none;
        overflow: hidden;
      }
    }
  </style>
</head>
<body>
  <div class="pages-wrap">
    ${pagesHtml}
  </div>
</body>
</html>`;
}

async function downloadReportAsPdf(
  patient: PatientLabRecord,
  lab: LabBrandingConfig,
  withLetterhead: boolean,
  pdfFilename: string,
  previousResults?: Record<string, string>
): Promise<Blob | null> {
  if (typeof window === 'undefined') return null;

  const pdfBlob = await buildDirectPdfBlob(patient, lab, withLetterhead, previousResults);
  if (!pdfBlob) {
    const htmlContent = buildA4ReportHtml(patient, lab, { withLetterhead, previousResults });
    triggerHtmlDownload(htmlContent, pdfFilename.replace(/\.pdf$/i, '.html'));
    return null;
  }

  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = pdfFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return pdfBlob;
}

function openPrintWindow(htmlContent: string) {
  if (typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=940,height=1040');
  if (!win) {
    alert('Please allow pop-ups in your browser to print reports and bills.');
    return;
  }
  win.document.open();
  win.document.write(htmlContent);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 350);
}

export function generateA4Report(
  patient: PatientLabRecord,
  lab: LabBrandingConfig,
  options: { withLetterhead: boolean; downloadOnly?: boolean; previousResults?: Record<string, string> }
) {
  const { withLetterhead, downloadOnly, previousResults } = options;
  const suffix = withLetterhead ? 'With_Letterhead' : 'Without_Letterhead';

  if (downloadOnly) {
    void downloadReportAsPdf(
      patient,
      lab,
      withLetterhead,
      `Report_A4_${suffix}_${patient.reg_no}.pdf`,
      previousResults
    );
    return;
  }

  const html = buildA4ReportHtml(patient, lab, { withLetterhead, previousResults });
  openPrintWindow(html);
}

export function shareReportPdfOnWhatsApp(
  patient: PatientLabRecord,
  lab: LabBrandingConfig,
  previousResults?: Record<string, string>
): string {
  if (typeof window === 'undefined') return '';

  const safeName = (patient.patient_name || 'Patient')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_');
  const pdfFilename = `Report_${patient.reg_no}_${safeName}.pdf`;

  void (async () => {
    const blob = await downloadReportAsPdf(patient, lab, true, pdfFilename, previousResults);
    if (
      blob &&
      typeof navigator !== 'undefined' &&
      typeof (navigator as any).share === 'function'
    ) {
      try {
        const fileObj = new File([blob], pdfFilename, { type: 'application/pdf' });
        if (!(navigator as any).canShare || (navigator as any).canShare({ files: [fileObj] })) {
          await (navigator as any).share({
            files: [fileObj],
            title: pdfFilename,
          });
          return;
        }
      } catch {
        // Fall through to WhatsApp Web chat link
      }
    }

    const cleanPhone = (patient.phone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const waUrl = waPhone ? `https://wa.me/${waPhone}` : 'https://wa.me/';
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  })();

  return pdfFilename;
}

export function generateBillInvoice(
  patient: PatientLabRecord,
  lab: LabBrandingConfig,
  options: { size: 'A4' | 'A5'; withLetterhead: boolean; downloadOnly?: boolean }
) {
  const { size, withLetterhead, downloadOnly } = options;
  const isA5 = size === 'A5';
  const safeTests = Array.isArray(patient.tests) ? patient.tests : [];

  const rowsHtml = safeTests
    .map(
      (t, idx) => `
      <tr style="border-bottom:1px solid #cbd5e1;">
        <td style="padding:4px 6px;">${idx + 1}</td>
        <td style="padding:4px 6px;word-break:break-word;">${upperText(t.name)}</td>
        <td style="padding:4px 6px;text-align:right;white-space:nowrap;">₹${Number(t.price).toFixed(2)}</td>
      </tr>
    `
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>BILL_${size}_${upperText(patient.reg_no)}</title>
  <style>
    @page { size: ${size} portrait; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #000000;
      background: #f1f5f9;
      margin: 0;
      padding: 12px;
      font-size: ${isA5 ? '10.5px' : '11.5px'};
    }
    .bill-box {
      width: 100%;
      max-width: ${isA5 ? '128mm' : '186mm'};
      margin: 0 auto;
      background: #ffffff;
      padding: ${isA5 ? '8mm' : '10mm'};
      border: 1px solid #cbd5e1;
      border-radius: 4px;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .bill-box {
        width: 100%;
        max-width: 100%;
        padding: ${isA5 ? '9mm' : '10mm'};
        border: none;
        border-radius: 0;
      }
    }
  </style>
</head>
<body>
  <div class="bill-box">
    ${buildLetterheadHeaderHtml(lab, withLetterhead)}

    <div style="text-align:center;font-weight:900;font-size:${isA5 ? '11.5px' : '13.5px'};border-top:1px solid #000000;border-bottom:1px solid #000000;padding:4px 0;margin-bottom:8px;">
      DIAGNOSTIC CASH / CREDIT RECEIPT (${size})
    </div>

    <table style="width:100%;margin-bottom:8px;border-collapse:collapse;font-size:${isA5 ? '10px' : '11px'};">
      <tr>
        <td style="padding:2px 4px 2px 0;"><strong>BILL / REG NO:</strong> ${upperText(patient.reg_no)}</td>
        <td style="padding:2px 0 2px 4px;text-align:right;white-space:nowrap;"><strong>DATE:</strong> ${upperText(patient.visit_date)}</td>
      </tr>
      <tr>
        <td style="padding:2px 4px 2px 0;"><strong>PATIENT:</strong> ${upperText(patient.title)} ${upperText(patient.patient_name)} (${upperText(patient.age)}${upperText(patient.age_unit)}/${upperText(patient.gender)})</td>
        <td style="padding:2px 0 2px 4px;text-align:right;white-space:nowrap;"><strong>MOBILE:</strong> ${upperText(patient.phone || '—')}</td>
      </tr>
      <tr>
        <td style="padding:2px 4px 2px 0;"><strong>REF. DOCTOR:</strong> ${upperText(patient.referring_doctor || 'SELF')}</td>
        <td style="padding:2px 0 2px 4px;text-align:right;"><strong>MODE:</strong> ${upperText(patient.payment_mode)} (${upperText(patient.payment_status)})</td>
      </tr>
    </table>

    <table style="width:100%;border-collapse:collapse;border:1px solid #000000;">
      <thead>
        <tr style="background:#e2e8f0;border-bottom:1px solid #000000;">
          <th style="padding:4px 6px;text-align:left;width:9%;">#</th>
          <th style="padding:4px 6px;text-align:left;width:65%;">INVESTIGATION / PANEL</th>
          <th style="padding:4px 6px;text-align:right;width:26%;">AMOUNT (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div style="margin-top:8px;display:flex;justify-content:flex-end;">
      <table style="width:${isA5 ? '70%' : '52%'};border-collapse:collapse;font-size:${isA5 ? '10px' : '11px'};">
        <tr>
          <td style="padding:2px 4px;">SUBTOTAL:</td>
          <td style="padding:2px 4px;text-align:right;white-space:nowrap;">₹${Number(patient.subtotal).toFixed(2)}</td>
        </tr>
        <tr>
          <td style="padding:2px 4px;">DISCOUNT:</td>
          <td style="padding:2px 4px;text-align:right;white-space:nowrap;">- ₹${Number(patient.discount).toFixed(2)}</td>
        </tr>
        <tr style="border-top:1px solid #000000;font-weight:900;">
          <td style="padding:3px 4px;">NET PAYABLE:</td>
          <td style="padding:3px 4px;text-align:right;white-space:nowrap;">₹${Number(patient.net_payable).toFixed(2)}</td>
        </tr>
        <tr>
          <td style="padding:2px 4px;">PAID AMOUNT:</td>
          <td style="padding:2px 4px;text-align:right;white-space:nowrap;">₹${Number(patient.paid_amount).toFixed(2)}</td>
        </tr>
        <tr style="font-weight:900;color:${patient.balance_due > 0 ? '#000000' : '#15803d'};">
          <td style="padding:2px 4px;">BALANCE DUE:</td>
          <td style="padding:2px 4px;text-align:right;white-space:nowrap;">₹${Number(patient.balance_due).toFixed(2)}</td>
        </tr>
      </table>
    </div>

    <div style="margin-top:16px;display:flex;justify-content:space-between;align-items:flex-end;gap:10px;">
      <div style="font-size:9.5px;color:#475569;">THANK YOU FOR CHOOSING ${upperText(lab.print_lab_name || lab.lab_name)}</div>
      <div style="text-align:center;flex-shrink:0;">
        <div style="border-top:1px solid #000000;padding-top:3px;font-size:10px;font-weight:800;">AUTHORIZED BILLING SIGNATORY</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  if (downloadOnly) {
    triggerHtmlDownload(html, `Bill_${size}_${patient.reg_no}.html`);
    return;
  }
  openPrintWindow(html);
}

export function generateBarcodeLabels(
  patients: PatientLabRecord[],
  labName: string,
  downloadOnly?: boolean
) {
  const labelsHtml = patients
    .map((p) => {
      const safeTests = Array.isArray(p.tests) ? p.tests : [];
      const barcodeHtml = buildInlineBarcodeHtml(p.reg_no);
      const sampleTypes = Array.from(new Set(safeTests.map((t) => t.sampleType))).join(', ');
      const genderInitial = (p.gender || '')[0] || '';
      return `
        <div style="border:1.5px solid #000000;border-radius:6px;padding:8px;width:235px;display:inline-block;margin:6px;text-align:center;page-break-inside:avoid;">
          <div style="font-size:10px;font-weight:900;text-transform:uppercase;">${upperText(labName)}</div>
          <div style="font-size:11px;font-weight:800;margin:2px 0;">${upperText(p.title)} ${upperText(p.patient_name)} (${upperText(p.age)}${upperText(p.age_unit)}/${upperText(genderInitial)})</div>
          ${barcodeHtml}
          <div style="font-size:9px;color:#334155;margin-top:2px;">${upperText(p.visit_date)} • ${upperText(sampleTypes || 'BLOOD')}</div>
        </div>
      `;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>BARCODE_LABELS</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; margin: 12px; }
  </style>
</head>
<body>
  ${labelsHtml}
</body>
</html>`;

  if (downloadOnly) {
    triggerHtmlDownload(
      html,
      patients.length === 1
        ? `Barcode_${patients[0].reg_no}.html`
        : `Batch_Barcodes_${new Date().toISOString().split('T')[0]}.html`
    );
    return;
  }
  openPrintWindow(html);
}

export function generateSampleCollectionSlip(
  patient: PatientLabRecord,
  labName: string,
  downloadOnly?: boolean
) {
  const safeTests = Array.isArray(patient.tests) ? patient.tests : [];
  const testsList = safeTests
    .map(
      (t, i) =>
        `<li><strong>${i + 1}. ${upperText(t.name)}</strong> — <em>${upperText(t.sampleType)}</em></li>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>TOKEN_SLIP_${upperText(patient.reg_no)}</title>
  <style>
    @page { size: A5 portrait; margin: 0.3in; }
    body { font-family: Arial, Helvetica, sans-serif; color: #000000; font-size: 12px; }
  </style>
</head>
<body>
  <div style="border:2px dashed #000000;padding:12px;border-radius:8px;">
    <div style="text-align:center;font-weight:900;font-size:15px;">${upperText(labName)}</div>
    <div style="text-align:center;font-size:12px;font-weight:800;margin-top:2px;">SAMPLE COLLECTION TOKEN SLIP</div>
    <hr />
    <div><strong>TOKEN / REG NO:</strong> ${upperText(patient.reg_no)}</div>
    <div><strong>DATE:</strong> ${upperText(patient.visit_date)}</div>
    <div><strong>PATIENT:</strong> ${upperText(patient.title)} ${upperText(patient.patient_name)} (${upperText(patient.age)} ${upperText(patient.age_unit)} / ${upperText(patient.gender)})</div>
    <div><strong>SAMPLE STATUS:</strong> ${upperText(patient.sample_status)}</div>
    <hr />
    <div style="font-weight:800;margin-bottom:4px;">REQUIRED SAMPLES / TUBES:</div>
    <ul style="margin:0;padding-left:18px;">${testsList}</ul>
  </div>
</body>
</html>`;

  if (downloadOnly) {
    triggerHtmlDownload(html, `Sample_Slip_${patient.reg_no}.html`);
    return;
  }
  openPrintWindow(html);
}

export function exportPatientsToCsv(patients: PatientLabRecord[], filename: string) {
  const headers = [
    'Reg_No',
    'Visit_Date',
    'Patient_Name',
    'Age',
    'Gender',
    'Phone',
    'Patient_Type',
    'B2B_Partner',
    'Referring_Doctor',
    'Tests',
    'Subtotal',
    'Discount',
    'Net_Payable',
    'Paid_Amount',
    'Balance_Due',
    'Payment_Mode',
    'Payment_Status',
    'Sample_Status',
    'Results_Entered',
  ];

  const escapeCsv = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = patients.map((p) => {
    const safeTests = Array.isArray(p.tests) ? p.tests : [];
    return [
      p.reg_no,
      p.visit_date,
      `${p.title} ${p.patient_name}`.trim(),
      `${p.age} ${p.age_unit}`,
      p.gender,
      p.phone,
      p.patient_type,
      p.b2b_partner_name || '',
      p.referring_doctor,
      safeTests.map((t) => t.name).join('; '),
      p.subtotal,
      p.discount,
      p.net_payable,
      p.paid_amount,
      p.balance_due,
      p.payment_mode,
      p.payment_status,
      p.sample_status,
      p.results_entered ? 'Yes' : 'No',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}