export interface TestParameter {
  id: string;
  name: string;
  unit: string;
  maleMin?: number;
  maleMax?: number;
  femaleMin?: number;
  femaleMax?: number;
  childMin?: number;
  childMax?: number;
  criticalLow?: number;
  criticalHigh?: number;
  referenceText: string;
  sampleType?: string;
}

export interface DiagnosticTestItem {
  id: string;
  code: string;
  name: string;
  department: string;
  price: number;
  sampleType: string;
  tatHours?: number;
  isPopular?: boolean;
  isPackage?: boolean;
  packageDiscountPrice?: number;
  includedTestCodes?: string[];
  parameters: TestParameter[];
}

export interface MasterHealthPackage {
  id: string;
  code: string;
  name: string;
  description: string;
  mrp: number;
  offerPrice: number;
  testCodes: string[];
}

export const DEPARTMENTS = [
  'All',
  'Popular',
  'Packages',
  'Hematology',
  'Biochemistry',
  'Serology & Immunology',
  'Clinical Pathology',
  'Hormones & Endocrinology',
  'Coagulation',
  'Vitamins & Minerals',
  'Microbiology',
  'Cardiac & Tumor Markers',
] as const;

export const CORE_DIAGNOSTIC_TESTS: DiagnosticTestItem[] = [
  {
    id: 'HEM-001',
    code: 'CBC',
    name: 'Complete Blood Count (CBC)',
    department: 'Hematology',
    price: 300,
    sampleType: 'EDTA Whole Blood',
    tatHours: 2,
    isPopular: true,
    parameters: [
      { id: 'cbc-hb', name: 'Hemoglobin (Hb)', unit: 'g/dL', maleMin: 13.0, maleMax: 17.0, femaleMin: 12.0, femaleMax: 15.5, childMin: 11.0, childMax: 14.5, criticalLow: 7.0, criticalHigh: 20.0, referenceText: 'M: 13.0-17.0 | F: 12.0-15.5 g/dL' },
      { id: 'cbc-tlc', name: 'Total Leukocyte Count (WBC)', unit: 'cells/cu.mm', maleMin: 4000, maleMax: 11000, femaleMin: 4000, femaleMax: 11000, childMin: 5000, childMax: 13000, criticalLow: 2000, criticalHigh: 30000, referenceText: '4,000 - 11,000 /cu.mm' },
      { id: 'cbc-rbc', name: 'RBC Count', unit: 'million/cu.mm', maleMin: 4.5, maleMax: 5.9, femaleMin: 4.0, femaleMax: 5.2, referenceText: 'M: 4.5-5.9 | F: 4.0-5.2 million/cu.mm' },
      { id: 'cbc-pcv', name: 'Packed Cell Volume (HCT)', unit: '%', maleMin: 40, maleMax: 50, femaleMin: 36, femaleMax: 46, referenceText: 'M: 40-50% | F: 36-46%' },
      { id: 'cbc-mcv', name: 'MCV', unit: 'fL', maleMin: 80, maleMax: 100, femaleMin: 80, femaleMax: 100, referenceText: '80 - 100 fL' },
      { id: 'cbc-mch', name: 'MCH', unit: 'pg', maleMin: 27, maleMax: 32, femaleMin: 27, femaleMax: 32, referenceText: '27 - 32 pg' },
      { id: 'cbc-mchc', name: 'MCHC', unit: 'g/dL', maleMin: 32, maleMax: 36, femaleMin: 32, femaleMax: 36, referenceText: '32 - 36 g/dL' },
      { id: 'cbc-plt', name: 'Platelet Count', unit: 'lakhs/cu.mm', maleMin: 1.5, maleMax: 4.5, femaleMin: 1.5, femaleMax: 4.5, criticalLow: 0.3, criticalHigh: 10.0, referenceText: '1.50 - 4.50 lakhs/cu.mm' },
      { id: 'cbc-neu', name: 'Neutrophils', unit: '%', maleMin: 40, maleMax: 75, femaleMin: 40, femaleMax: 75, referenceText: '40 - 75 %' },
      { id: 'cbc-lym', name: 'Lymphocytes', unit: '%', maleMin: 20, maleMax: 45, femaleMin: 20, femaleMax: 45, referenceText: '20 - 45 %' },
      { id: 'cbc-mon', name: 'Monocytes', unit: '%', maleMin: 2, maleMax: 10, femaleMin: 2, femaleMax: 10, referenceText: '2 - 10 %' },
      { id: 'cbc-eos', name: 'Eosinophils', unit: '%', maleMin: 1, maleMax: 6, femaleMin: 1, femaleMax: 6, referenceText: '1 - 6 %' },
      { id: 'cbc-bas', name: 'Basophils', unit: '%', maleMin: 0, maleMax: 1, femaleMin: 0, femaleMax: 1, referenceText: '0 - 1 %' },
    ],
  },
  {
    id: 'HEM-002',
    code: 'HB',
    name: 'Hemoglobin (Hb)',
    department: 'Hematology',
    price: 80,
    sampleType: 'EDTA Whole Blood',
    tatHours: 1,
    isPopular: true,
    parameters: [
      { id: 'hb-val', name: 'Hemoglobin (Hb)', unit: 'g/dL', maleMin: 13.0, maleMax: 17.0, femaleMin: 12.0, femaleMax: 15.5, criticalLow: 7.0, criticalHigh: 20.0, referenceText: 'M: 13.0-17.0 | F: 12.0-15.5 g/dL' },
    ],
  },
  {
    id: 'HEM-003',
    code: 'ESR',
    name: 'Erythrocyte Sedimentation Rate (ESR)',
    department: 'Hematology',
    price: 100,
    sampleType: 'EDTA / Citrate Blood',
    tatHours: 2,
    isPopular: true,
    parameters: [
      { id: 'esr-val', name: 'ESR (Westergren 1st Hr)', unit: 'mm/1st hr', maleMin: 0, maleMax: 15, femaleMin: 0, femaleMax: 20, referenceText: 'M: 0-15 | F: 0-20 mm/1st hr' },
    ],
  },
  {
    id: 'HEM-004',
    code: 'PLT',
    name: 'Platelet Count',
    department: 'Hematology',
    price: 120,
    sampleType: 'EDTA Whole Blood',
    tatHours: 1,
    isPopular: true,
    parameters: [
      { id: 'plt-val', name: 'Platelet Count', unit: 'lakhs/cu.mm', maleMin: 1.5, maleMax: 4.5, femaleMin: 1.5, femaleMax: 4.5, criticalLow: 0.3, referenceText: '1.50 - 4.50 lakhs/cu.mm' },
    ],
  },
  {
    id: 'HEM-005',
    code: 'BGR',
    name: 'Blood Grouping & Rh Typing',
    department: 'Hematology',
    price: 100,
    sampleType: 'EDTA Whole Blood',
    tatHours: 1,
    isPopular: true,
    parameters: [
      { id: 'bgr-abo', name: 'ABO Blood Group', unit: '', referenceText: 'A / B / AB / O' },
      { id: 'bgr-rh', name: 'Rh (D) Typing', unit: '', referenceText: 'Positive / Negative' },
    ],
  },
  {
    id: 'BIO-001',
    code: 'FBS',
    name: 'Fasting Blood Sugar (FBS)',
    department: 'Biochemistry',
    price: 80,
    sampleType: 'Fluoride Plasma',
    tatHours: 1,
    isPopular: true,
    parameters: [
      { id: 'fbs-val', name: 'Glucose - Fasting (FBS)', unit: 'mg/dL', maleMin: 70, maleMax: 100, femaleMin: 70, femaleMax: 100, criticalLow: 45, criticalHigh: 450, referenceText: '70 - 100 mg/dL' },
    ],
  },
  {
    id: 'BIO-002',
    code: 'PPBS',
    name: 'Post Prandial Blood Sugar (PPBS)',
    department: 'Biochemistry',
    price: 80,
    sampleType: 'Fluoride Plasma',
    tatHours: 1,
    isPopular: true,
    parameters: [
      { id: 'ppbs-val', name: 'Glucose - Post Prandial (PPBS)', unit: 'mg/dL', maleMin: 70, maleMax: 140, femaleMin: 70, femaleMax: 140, criticalLow: 45, criticalHigh: 500, referenceText: '70 - 140 mg/dL' },
    ],
  },
  {
    id: 'BIO-003',
    code: 'RBS',
    name: 'Random Blood Sugar (RBS)',
    department: 'Biochemistry',
    price: 80,
    sampleType: 'Fluoride Plasma',
    tatHours: 1,
    isPopular: true,
    parameters: [
      { id: 'rbs-val', name: 'Glucose - Random (RBS)', unit: 'mg/dL', maleMin: 70, maleMax: 140, femaleMin: 70, femaleMax: 140, criticalLow: 45, criticalHigh: 500, referenceText: '70 - 140 mg/dL' },
    ],
  },
  {
    id: 'BIO-004',
    code: 'HBA1C',
    name: 'Glycosylated Hemoglobin (HbA1c)',
    department: 'Biochemistry',
    price: 450,
    sampleType: 'EDTA Whole Blood',
    tatHours: 4,
    isPopular: true,
    parameters: [
      { id: 'hba1c-val', name: 'HbA1c', unit: '%', maleMin: 4.0, maleMax: 5.6, femaleMin: 4.0, femaleMax: 5.6, referenceText: 'Normal: <5.7% | Prediabetes: 5.7-6.4% | Diabetes: >=6.5%' },
      { id: 'hba1c-eag', name: 'Estimated Average Glucose (eAG)', unit: 'mg/dL', maleMin: 70, maleMax: 117, femaleMin: 70, femaleMax: 117, referenceText: '70 - 117 mg/dL' },
    ],
  },
  {
    id: 'BIO-005',
    code: 'LFT',
    name: 'Liver Function Test (LFT)',
    department: 'Biochemistry',
    price: 550,
    sampleType: 'Serum',
    tatHours: 3,
    isPopular: true,
    parameters: [
      { id: 'lft-tbil', name: 'Bilirubin - Total', unit: 'mg/dL', maleMin: 0.2, maleMax: 1.2, femaleMin: 0.2, femaleMax: 1.2, criticalHigh: 15.0, referenceText: '0.2 - 1.2 mg/dL' },
      { id: 'lft-dbil', name: 'Bilirubin - Direct', unit: 'mg/dL', maleMin: 0.0, maleMax: 0.3, femaleMin: 0.0, femaleMax: 0.3, referenceText: '0.0 - 0.3 mg/dL' },
      { id: 'lft-ibil', name: 'Bilirubin - Indirect', unit: 'mg/dL', maleMin: 0.1, maleMax: 0.9, femaleMin: 0.1, femaleMax: 0.9, referenceText: '0.1 - 0.9 mg/dL' },
      { id: 'lft-sgot', name: 'SGOT (AST)', unit: 'U/L', maleMin: 5, maleMax: 40, femaleMin: 5, femaleMax: 35, criticalHigh: 1000, referenceText: 'M: 5-40 | F: 5-35 U/L' },
      { id: 'lft-sgpt', name: 'SGPT (ALT)', unit: 'U/L', maleMin: 7, maleMax: 45, femaleMin: 7, femaleMax: 35, criticalHigh: 1000, referenceText: 'M: 7-45 | F: 7-35 U/L' },
      { id: 'lft-alp', name: 'Alkaline Phosphatase (ALP)', unit: 'U/L', maleMin: 40, maleMax: 130, femaleMin: 35, femaleMax: 105, referenceText: '40 - 130 U/L' },
      { id: 'lft-tp', name: 'Total Protein', unit: 'g/dL', maleMin: 6.4, maleMax: 8.3, femaleMin: 6.4, femaleMax: 8.3, referenceText: '6.4 - 8.3 g/dL' },
      { id: 'lft-alb', name: 'Albumin', unit: 'g/dL', maleMin: 3.5, maleMax: 5.2, femaleMin: 3.5, femaleMax: 5.2, referenceText: '3.5 - 5.2 g/dL' },
      { id: 'lft-glb', name: 'Globulin', unit: 'g/dL', maleMin: 2.0, maleMax: 3.5, femaleMin: 2.0, femaleMax: 3.5, referenceText: '2.0 - 3.5 g/dL' },
      { id: 'lft-agr', name: 'A/G Ratio', unit: '', maleMin: 1.1, maleMax: 2.2, femaleMin: 1.1, femaleMax: 2.2, referenceText: '1.1 - 2.2' },
    ],
  },
  {
    id: 'BIO-006',
    code: 'KFT',
    name: 'Kidney / Renal Function Test (KFT / RFT)',
    department: 'Biochemistry',
    price: 500,
    sampleType: 'Serum',
    tatHours: 3,
    isPopular: true,
    parameters: [
      { id: 'kft-urea', name: 'Blood Urea', unit: 'mg/dL', maleMin: 15, maleMax: 40, femaleMin: 15, femaleMax: 40, referenceText: '15 - 40 mg/dL' },
      { id: 'kft-bun', name: 'BUN (Blood Urea Nitrogen)', unit: 'mg/dL', maleMin: 7, maleMax: 20, femaleMin: 7, femaleMax: 20, referenceText: '7 - 20 mg/dL' },
      { id: 'kft-crea', name: 'Serum Creatinine', unit: 'mg/dL', maleMin: 0.7, maleMax: 1.3, femaleMin: 0.6, femaleMax: 1.1, criticalHigh: 6.0, referenceText: 'M: 0.7-1.3 | F: 0.6-1.1 mg/dL' },
      { id: 'kft-ua', name: 'Serum Uric Acid', unit: 'mg/dL', maleMin: 3.5, maleMax: 7.2, femaleMin: 2.6, femaleMax: 6.0, referenceText: 'M: 3.5-7.2 | F: 2.6-6.0 mg/dL' },
      { id: 'kft-na', name: 'Sodium (Na+)', unit: 'mmol/L', maleMin: 135, maleMax: 145, femaleMin: 135, femaleMax: 145, criticalLow: 120, criticalHigh: 160, referenceText: '135 - 145 mmol/L' },
      { id: 'kft-k', name: 'Potassium (K+)', unit: 'mmol/L', maleMin: 3.5, maleMax: 5.1, femaleMin: 3.5, femaleMax: 5.1, criticalLow: 2.8, criticalHigh: 6.2, referenceText: '3.5 - 5.1 mmol/L' },
      { id: 'kft-cl', name: 'Chloride (Cl-)', unit: 'mmol/L', maleMin: 98, maleMax: 107, femaleMin: 98, femaleMax: 107, referenceText: '98 - 107 mmol/L' },
    ],
  },
  {
    id: 'BIO-007',
    code: 'LIPID',
    name: 'Lipid Profile',
    department: 'Biochemistry',
    price: 500,
    sampleType: 'Serum (Fasting)',
    tatHours: 3,
    isPopular: true,
    parameters: [
      { id: 'lip-chol', name: 'Total Cholesterol', unit: 'mg/dL', maleMin: 125, maleMax: 200, femaleMin: 125, femaleMax: 200, referenceText: 'Desirable: <200 mg/dL' },
      { id: 'lip-trig', name: 'Triglycerides', unit: 'mg/dL', maleMin: 40, maleMax: 150, femaleMin: 40, femaleMax: 150, criticalHigh: 1000, referenceText: 'Normal: <150 mg/dL' },
      { id: 'lip-hdl', name: 'HDL Cholesterol', unit: 'mg/dL', maleMin: 40, maleMax: 60, femaleMin: 50, femaleMax: 70, referenceText: 'M: >40 | F: >50 mg/dL' },
      { id: 'lip-ldl', name: 'LDL Cholesterol', unit: 'mg/dL', maleMin: 0, maleMax: 100, femaleMin: 0, femaleMax: 100, referenceText: 'Optimal: <100 mg/dL' },
      { id: 'lip-vldl', name: 'VLDL Cholesterol', unit: 'mg/dL', maleMin: 5, maleMax: 30, femaleMin: 5, femaleMax: 30, referenceText: '5 - 30 mg/dL' },
      { id: 'lip-ratio', name: 'Total Chol / HDL Ratio', unit: '', maleMin: 0, maleMax: 4.5, femaleMin: 0, femaleMax: 4.0, referenceText: '< 4.5' },
    ],
  },
  {
    id: 'BIO-008',
    code: 'CREAT',
    name: 'Serum Creatinine',
    department: 'Biochemistry',
    price: 150,
    sampleType: 'Serum',
    tatHours: 2,
    isPopular: true,
    parameters: [
      { id: 'crea-single', name: 'Serum Creatinine', unit: 'mg/dL', maleMin: 0.7, maleMax: 1.3, femaleMin: 0.6, femaleMax: 1.1, criticalHigh: 6.0, referenceText: 'M: 0.7-1.3 | F: 0.6-1.1 mg/dL' },
    ],
  },
  {
    id: 'BIO-009',
    code: 'URIC',
    name: 'Serum Uric Acid',
    department: 'Biochemistry',
    price: 150,
    sampleType: 'Serum',
    tatHours: 2,
    parameters: [
      { id: 'ua-single', name: 'Serum Uric Acid', unit: 'mg/dL', maleMin: 3.5, maleMax: 7.2, femaleMin: 2.6, femaleMax: 6.0, referenceText: 'M: 3.5-7.2 | F: 2.6-6.0 mg/dL' },
    ],
  },
  {
    id: 'HOR-001',
    code: 'TFT',
    name: 'Thyroid Function Test (T3, T4, TSH)',
    department: 'Hormones & Endocrinology',
    price: 550,
    sampleType: 'Serum',
    tatHours: 4,
    isPopular: true,
    parameters: [
      { id: 'tft-t3', name: 'Triiodothyronine (Total T3)', unit: 'ng/mL', maleMin: 0.8, maleMax: 2.0, femaleMin: 0.8, femaleMax: 2.0, referenceText: '0.80 - 2.00 ng/mL' },
      { id: 'tft-t4', name: 'Thyroxine (Total T4)', unit: 'µg/dL', maleMin: 5.1, maleMax: 14.1, femaleMin: 5.1, femaleMax: 14.1, referenceText: '5.10 - 14.10 µg/dL' },
      { id: 'tft-tsh', name: 'Thyroid Stimulating Hormone (TSH)', unit: 'µIU/mL', maleMin: 0.4, maleMax: 4.5, femaleMin: 0.4, femaleMax: 4.5, referenceText: '0.40 - 4.50 µIU/mL' },
    ],
  },
  {
    id: 'HOR-002',
    code: 'TSH',
    name: 'Thyroid Stimulating Hormone (TSH)',
    department: 'Hormones & Endocrinology',
    price: 250,
    sampleType: 'Serum',
    tatHours: 4,
    isPopular: true,
    parameters: [
      { id: 'tsh-single', name: 'TSH (Ultrasensitive)', unit: 'µIU/mL', maleMin: 0.4, maleMax: 4.5, femaleMin: 0.4, femaleMax: 4.5, referenceText: '0.40 - 4.50 µIU/mL' },
    ],
  },
  {
    id: 'SER-001',
    code: 'WIDAL',
    name: 'Widal Test (Slide / Tube Agglutination)',
    department: 'Serology & Immunology',
    price: 150,
    sampleType: 'Serum',
    tatHours: 2,
    isPopular: true,
    parameters: [
      { id: 'wid-to', name: 'Salmonella Typhi "O"', unit: 'Titre', referenceText: 'Significant Titre >= 1:80' },
      { id: 'wid-th', name: 'Salmonella Typhi "H"', unit: 'Titre', referenceText: 'Significant Titre >= 1:80' },
      { id: 'wid-ah', name: 'Salmonella Paratyphi "AH"', unit: 'Titre', referenceText: 'Negative (< 1:80)' },
      { id: 'wid-bh', name: 'Salmonella Paratyphi "BH"', unit: 'Titre', referenceText: 'Negative (< 1:80)' },
    ],
  },
  {
    id: 'SER-002',
    code: 'DENGUE',
    name: 'Dengue Profile (NS1 Antigen, IgG & IgM)',
    department: 'Serology & Immunology',
    price: 650,
    sampleType: 'Serum',
    tatHours: 2,
    isPopular: true,
    parameters: [
      { id: 'den-ns1', name: 'Dengue NS1 Antigen', unit: '', referenceText: 'Non-Reactive' },
      { id: 'den-igm', name: 'Dengue IgM Antibody', unit: '', referenceText: 'Non-Reactive' },
      { id: 'den-igg', name: 'Dengue IgG Antibody', unit: '', referenceText: 'Non-Reactive' },
    ],
  },
  {
    id: 'SER-003',
    code: 'CRP',
    name: 'C-Reactive Protein (CRP Quantitative)',
    department: 'Serology & Immunology',
    price: 350,
    sampleType: 'Serum',
    tatHours: 2,
    isPopular: true,
    parameters: [
      { id: 'crp-val', name: 'C-Reactive Protein (CRP)', unit: 'mg/L', maleMin: 0, maleMax: 6.0, femaleMin: 0, femaleMax: 6.0, referenceText: '< 6.0 mg/L' },
    ],
  },
  {
    id: 'SER-004',
    code: 'RA',
    name: 'Rheumatoid Arthritis (RA Factor)',
    department: 'Serology & Immunology',
    price: 300,
    sampleType: 'Serum',
    tatHours: 2,
    parameters: [
      { id: 'ra-val', name: 'RA Factor (Quantitative)', unit: 'IU/mL', maleMin: 0, maleMax: 20, femaleMin: 0, femaleMax: 20, referenceText: '< 20 IU/mL' },
    ],
  },
  {
    id: 'SER-005',
    code: 'HIV',
    name: 'HIV 1 & 2 Antibodies (Tridot / Rapid)',
    department: 'Serology & Immunology',
    price: 300,
    sampleType: 'Serum',
    tatHours: 2,
    parameters: [
      { id: 'hiv-val', name: 'HIV 1 & 2 Screening', unit: '', referenceText: 'Non-Reactive' },
    ],
  },
  {
    id: 'SER-006',
    code: 'HBSAG',
    name: 'HBsAg (Hepatitis B Surface Antigen)',
    department: 'Serology & Immunology',
    price: 250,
    sampleType: 'Serum',
    tatHours: 2,
    parameters: [
      { id: 'hbsag-val', name: 'HBsAg Screening', unit: '', referenceText: 'Non-Reactive' },
    ],
  },
  {
    id: 'SER-007',
    code: 'HCV',
    name: 'Anti-HCV (Hepatitis C Virus)',
    department: 'Serology & Immunology',
    price: 350,
    sampleType: 'Serum',
    tatHours: 2,
    parameters: [
      { id: 'hcv-val', name: 'HCV Antibodies', unit: '', referenceText: 'Non-Reactive' },
    ],
  },
  {
    id: 'SER-008',
    code: 'VDRL',
    name: 'VDRL / RPR (Syphilis Screening)',
    department: 'Serology & Immunology',
    price: 150,
    sampleType: 'Serum',
    tatHours: 2,
    parameters: [
      { id: 'vdrl-val', name: 'VDRL / RPR', unit: '', referenceText: 'Non-Reactive' },
    ],
  },
  {
    id: 'SER-009',
    code: 'MP',
    name: 'Malaria Parasite (Card / Smear)',
    department: 'Serology & Immunology',
    price: 200,
    sampleType: 'EDTA Whole Blood',
    tatHours: 1,
    parameters: [
      { id: 'mp-pf', name: 'P. falciparum Antigen', unit: '', referenceText: 'Negative' },
      { id: 'mp-pv', name: 'P. vivax Antigen', unit: '', referenceText: 'Negative' },
    ],
  },
  {
    id: 'PAT-001',
    code: 'URINE',
    name: 'Urine Routine & Microscopy (CUE)',
    department: 'Clinical Pathology',
    price: 150,
    sampleType: 'Urine (Mid-Stream)',
    tatHours: 2,
    isPopular: true,
    parameters: [
      { id: 'ur-col', name: 'Colour', unit: '', referenceText: 'Pale Yellow' },
      { id: 'ur-app', name: 'Appearance', unit: '', referenceText: 'Clear' },
      { id: 'ur-ph', name: 'pH Reaction', unit: '', maleMin: 4.5, maleMax: 8.0, femaleMin: 4.5, femaleMax: 8.0, referenceText: '4.5 - 8.0' },
      { id: 'ur-sg', name: 'Specific Gravity', unit: '', maleMin: 1.005, maleMax: 1.030, femaleMin: 1.005, femaleMax: 1.030, referenceText: '1.005 - 1.030' },
      { id: 'ur-pro', name: 'Urine Protein / Albumin', unit: '', referenceText: 'Nil' },
      { id: 'ur-sug', name: 'Urine Sugar / Glucose', unit: '', referenceText: 'Nil' },
      { id: 'ur-ket', name: 'Ketone Bodies', unit: '', referenceText: 'Negative' },
      { id: 'ur-pus', name: 'Pus Cells (WBC)', unit: '/hpf', maleMin: 0, maleMax: 5, femaleMin: 0, femaleMax: 5, referenceText: '0 - 5 /hpf' },
      { id: 'ur-rbc', name: 'Red Blood Cells (RBC)', unit: '/hpf', maleMin: 0, maleMax: 2, femaleMin: 0, femaleMax: 2, referenceText: 'Nil (0 - 2 /hpf)' },
      { id: 'ur-epi', name: 'Epithelial Cells', unit: '/hpf', maleMin: 0, maleMax: 5, femaleMin: 0, femaleMax: 5, referenceText: '0 - 5 /hpf' },
      { id: 'ur-cast', name: 'Casts & Crystals', unit: '', referenceText: 'Nil' },
    ],
  },
  {
    id: 'VIT-001',
    code: 'VITD',
    name: 'Vitamin D (25-Hydroxy)',
    department: 'Vitamins & Minerals',
    price: 900,
    sampleType: 'Serum',
    tatHours: 6,
    isPopular: true,
    parameters: [
      { id: 'vitd-val', name: '25-OH Vitamin D Total', unit: 'ng/mL', maleMin: 30, maleMax: 100, femaleMin: 30, femaleMax: 100, referenceText: 'Sufficient: 30 - 100 ng/mL' },
    ],
  },
  {
    id: 'VIT-002',
    code: 'VITB12',
    name: 'Vitamin B12 (Cyanocobalamin)',
    department: 'Vitamins & Minerals',
    price: 750,
    sampleType: 'Serum',
    tatHours: 6,
    isPopular: true,
    parameters: [
      { id: 'vitb12-val', name: 'Vitamin B12', unit: 'pg/mL', maleMin: 200, maleMax: 900, femaleMin: 200, femaleMax: 900, referenceText: '200 - 900 pg/mL' },
    ],
  },
  {
    id: 'VIT-003',
    code: 'CALC',
    name: 'Serum Calcium (Total)',
    department: 'Vitamins & Minerals',
    price: 180,
    sampleType: 'Serum',
    tatHours: 2,
    parameters: [
      { id: 'calc-val', name: 'Serum Calcium', unit: 'mg/dL', maleMin: 8.5, maleMax: 10.5, femaleMin: 8.5, femaleMax: 10.5, criticalLow: 6.5, criticalHigh: 13.0, referenceText: '8.5 - 10.5 mg/dL' },
    ],
  },
  {
    id: 'COA-001',
    code: 'PTINR',
    name: 'Prothrombin Time (PT / INR)',
    department: 'Coagulation',
    price: 300,
    sampleType: 'Sodium Citrate Plasma',
    tatHours: 2,
    parameters: [
      { id: 'pt-sec', name: 'Prothrombin Time (Patient)', unit: 'Seconds', maleMin: 11.0, maleMax: 14.5, femaleMin: 11.0, femaleMax: 14.5, referenceText: '11.0 - 14.5 Seconds' },
      { id: 'pt-inr', name: 'INR', unit: '', maleMin: 0.8, maleMax: 1.2, femaleMin: 0.8, femaleMax: 1.2, criticalHigh: 4.5, referenceText: '0.8 - 1.2' },
    ],
  },
  {
    id: 'COA-002',
    code: 'BTCT',
    name: 'Bleeding Time & Clotting Time (BT / CT)',
    department: 'Coagulation',
    price: 100,
    sampleType: 'Capillary / Whole Blood',
    tatHours: 1,
    parameters: [
      { id: 'bt-val', name: 'Bleeding Time (BT)', unit: 'Minutes', maleMin: 1, maleMax: 5, femaleMin: 1, femaleMax: 5, referenceText: '1 - 5 Minutes' },
      { id: 'ct-val', name: 'Clotting Time (CT)', unit: 'Minutes', maleMin: 3, maleMax: 8, femaleMin: 3, femaleMax: 8, referenceText: '3 - 8 Minutes' },
    ],
  },
  {
    id: 'CAR-001',
    code: 'TROP',
    name: 'Troponin-I (Cardiac Marker)',
    department: 'Cardiac & Tumor Markers',
    price: 850,
    sampleType: 'Serum / Heparin Plasma',
    tatHours: 1,
    parameters: [
      { id: 'trop-val', name: 'Troponin-I', unit: 'ng/mL', maleMin: 0, maleMax: 0.04, femaleMin: 0, femaleMax: 0.04, criticalHigh: 0.4, referenceText: '< 0.04 ng/mL' },
    ],
  },
];

interface ExtendedTestTuple {
  id: string;
  code: string;
  name: string;
  department: string;
  price: number;
  sampleType: string;
  unit: string;
  referenceText: string;
  minVal?: number;
  maxVal?: number;
}

const EXTENDED_TEST_DEFINITIONS: ExtendedTestTuple[] = [
  { id: 'HEM-006', code: 'RETIC', name: 'Reticulocyte Count', department: 'Hematology', price: 180, sampleType: 'EDTA Whole Blood', unit: '%', referenceText: '0.5 - 2.0 %', minVal: 0.5, maxVal: 2.0 },
  { id: 'HEM-007', code: 'AEC', name: 'Absolute Eosinophil Count (AEC)', department: 'Hematology', price: 150, sampleType: 'EDTA Whole Blood', unit: 'cells/cu.mm', referenceText: '40 - 440 /cu.mm', minVal: 40, maxVal: 440 },
  { id: 'HEM-008', code: 'ANC', name: 'Absolute Neutrophil Count (ANC)', department: 'Hematology', price: 180, sampleType: 'EDTA Whole Blood', unit: 'cells/cu.mm', referenceText: '2000 - 7500 /cu.mm', minVal: 2000, maxVal: 7500 },
  { id: 'HEM-009', code: 'ALC', name: 'Absolute Lymphocyte Count (ALC)', department: 'Hematology', price: 180, sampleType: 'EDTA Whole Blood', unit: 'cells/cu.mm', referenceText: '1000 - 4000 /cu.mm', minVal: 1000, maxVal: 4000 },
  { id: 'HEM-010', code: 'PS', name: 'Peripheral Blood Smear Examination', department: 'Hematology', price: 200, sampleType: 'EDTA Whole Blood', unit: '', referenceText: 'Normocytic Normochromic' },
  { id: 'HEM-011', code: 'MP-SMEAR', name: 'Malaria Parasite (Thick & Thin Smear)', department: 'Hematology', price: 120, sampleType: 'EDTA Whole Blood', unit: '', referenceText: 'No Malaria Parasite Seen' },
  { id: 'HEM-012', code: 'MF', name: 'Microfilaria (Peripheral Smear)', department: 'Hematology', price: 150, sampleType: 'EDTA Whole Blood', unit: '', referenceText: 'Negative' },
  { id: 'HEM-013', code: 'SICKLE', name: 'Sickling Test (HbS Screening)', department: 'Hematology', price: 200, sampleType: 'EDTA Whole Blood', unit: '', referenceText: 'Negative' },
  { id: 'HEM-014', code: 'G6PD', name: 'G6PD Quantitative Assay', department: 'Hematology', price: 600, sampleType: 'EDTA Whole Blood', unit: 'U/g Hb', referenceText: '4.6 - 13.5 U/g Hb', minVal: 4.6, maxVal: 13.5 },
  { id: 'HEM-015', code: 'HB-ELEC', name: 'Hemoglobin Electrophoresis (HPLC)', department: 'Hematology', price: 950, sampleType: 'EDTA Whole Blood', unit: '%', referenceText: 'HbA: >95%, HbA2: 1.5-3.5%' },
  { id: 'COA-003', code: 'APTT', name: 'Activated Partial Thromboplastin Time (aPTT)', department: 'Coagulation', price: 350, sampleType: 'Citrate Plasma', unit: 'Seconds', referenceText: '25 - 36 Seconds', minVal: 25, maxVal: 36 },
  { id: 'COA-004', code: 'DDIMER', name: 'D-Dimer Quantitative', department: 'Coagulation', price: 950, sampleType: 'Citrate Plasma', unit: 'ng/mL', referenceText: '< 500 ng/mL', minVal: 0, maxVal: 500 },
  { id: 'COA-005', code: 'FIB', name: 'Fibrinogen Level', department: 'Coagulation', price: 550, sampleType: 'Citrate Plasma', unit: 'mg/dL', referenceText: '200 - 400 mg/dL', minVal: 200, maxVal: 400 },
  { id: 'BIO-010', code: 'OGTT-2', name: 'Oral Glucose Tolerance Test (OGTT 2-Hr)', department: 'Biochemistry', price: 220, sampleType: 'Fluoride Plasma', unit: 'mg/dL', referenceText: 'Fasting <100 | 2-Hr <140 mg/dL', minVal: 70, maxVal: 140 },
  { id: 'BIO-011', code: 'GCT', name: 'Glucose Challenge Test (GCT 75g)', department: 'Biochemistry', price: 150, sampleType: 'Fluoride Plasma', unit: 'mg/dL', referenceText: '< 140 mg/dL', minVal: 70, maxVal: 140 },
  { id: 'BIO-012', code: 'UREA', name: 'Blood Urea', department: 'Biochemistry', price: 140, sampleType: 'Serum', unit: 'mg/dL', referenceText: '15 - 40 mg/dL', minVal: 15, maxVal: 40 },
  { id: 'BIO-013', code: 'BUN', name: 'Blood Urea Nitrogen (BUN)', department: 'Biochemistry', price: 140, sampleType: 'Serum', unit: 'mg/dL', referenceText: '7 - 20 mg/dL', minVal: 7, maxVal: 20 },
  { id: 'BIO-014', code: 'EGFR', name: 'Estimated GFR (eGFR)', department: 'Biochemistry', price: 250, sampleType: 'Serum', unit: 'mL/min/1.73m²', referenceText: '> 90 mL/min', minVal: 90, maxVal: 150 },
  { id: 'BIO-015', code: 'BIL-T', name: 'Serum Bilirubin (Total & Direct)', department: 'Biochemistry', price: 180, sampleType: 'Serum', unit: 'mg/dL', referenceText: '0.2 - 1.2 mg/dL', minVal: 0.2, maxVal: 1.2 },
  { id: 'BIO-016', code: 'SGOT', name: 'SGOT (AST)', department: 'Biochemistry', price: 150, sampleType: 'Serum', unit: 'U/L', referenceText: '5 - 40 U/L', minVal: 5, maxVal: 40 },
  { id: 'BIO-017', code: 'SGPT', name: 'SGPT (ALT)', department: 'Biochemistry', price: 150, sampleType: 'Serum', unit: 'U/L', referenceText: '7 - 45 U/L', minVal: 7, maxVal: 45 },
  { id: 'BIO-018', code: 'ALP', name: 'Alkaline Phosphatase (ALP)', department: 'Biochemistry', price: 160, sampleType: 'Serum', unit: 'U/L', referenceText: '40 - 130 U/L', minVal: 40, maxVal: 130 },
  { id: 'BIO-019', code: 'GGT', name: 'Gamma Glutamyl Transferase (GGT)', department: 'Biochemistry', price: 280, sampleType: 'Serum', unit: 'U/L', referenceText: '8 - 61 U/L', minVal: 8, maxVal: 61 },
  { id: 'BIO-020', code: 'TP-ALB', name: 'Total Protein & Albumin', department: 'Biochemistry', price: 200, sampleType: 'Serum', unit: 'g/dL', referenceText: '6.4 - 8.3 g/dL', minVal: 6.4, maxVal: 8.3 },
  { id: 'BIO-021', code: 'ALB', name: 'Serum Albumin', department: 'Biochemistry', price: 140, sampleType: 'Serum', unit: 'g/dL', referenceText: '3.5 - 5.2 g/dL', minVal: 3.5, maxVal: 5.2 },
  { id: 'BIO-022', code: 'CHOL', name: 'Total Cholesterol', department: 'Biochemistry', price: 150, sampleType: 'Serum', unit: 'mg/dL', referenceText: '< 200 mg/dL', minVal: 100, maxVal: 200 },
  { id: 'BIO-023', code: 'TRIG', name: 'Serum Triglycerides', department: 'Biochemistry', price: 180, sampleType: 'Serum', unit: 'mg/dL', referenceText: '< 150 mg/dL', minVal: 40, maxVal: 150 },
  { id: 'BIO-024', code: 'HDL', name: 'HDL Cholesterol Direct', department: 'Biochemistry', price: 200, sampleType: 'Serum', unit: 'mg/dL', referenceText: '> 40 mg/dL', minVal: 40, maxVal: 80 },
  { id: 'BIO-025', code: 'LDL', name: 'LDL Cholesterol Direct', department: 'Biochemistry', price: 220, sampleType: 'Serum', unit: 'mg/dL', referenceText: '< 100 mg/dL', minVal: 0, maxVal: 100 },
  { id: 'BIO-026', code: 'ELEC', name: 'Serum Electrolytes (Na, K, Cl)', department: 'Biochemistry', price: 350, sampleType: 'Serum', unit: 'mmol/L', referenceText: 'Na: 135-145 | K: 3.5-5.1', minVal: 135, maxVal: 145 },
  { id: 'BIO-027', code: 'NA', name: 'Serum Sodium (Na+)', department: 'Biochemistry', price: 160, sampleType: 'Serum', unit: 'mmol/L', referenceText: '135 - 145 mmol/L', minVal: 135, maxVal: 145 },
  { id: 'BIO-028', code: 'K', name: 'Serum Potassium (K+)', department: 'Biochemistry', price: 160, sampleType: 'Serum', unit: 'mmol/L', referenceText: '3.5 - 5.1 mmol/L', minVal: 3.5, maxVal: 5.1 },
  { id: 'BIO-029', code: 'CL', name: 'Serum Chloride (Cl-)', department: 'Biochemistry', price: 160, sampleType: 'Serum', unit: 'mmol/L', referenceText: '98 - 107 mmol/L', minVal: 98, maxVal: 107 },
  { id: 'BIO-030', code: 'AMYL', name: 'Serum Amylase', department: 'Biochemistry', price: 380, sampleType: 'Serum', unit: 'U/L', referenceText: '28 - 100 U/L', minVal: 28, maxVal: 100 },
  { id: 'BIO-031', code: 'LIPA', name: 'Serum Lipase', department: 'Biochemistry', price: 450, sampleType: 'Serum', unit: 'U/L', referenceText: '13 - 60 U/L', minVal: 13, maxVal: 60 },
  { id: 'BIO-032', code: 'LDH', name: 'Lactate Dehydrogenase (LDH)', department: 'Biochemistry', price: 350, sampleType: 'Serum', unit: 'U/L', referenceText: '140 - 280 U/L', minVal: 140, maxVal: 280 },
  { id: 'BIO-033', code: 'CPK-MB', name: 'CPK-MB Quantitative', department: 'Biochemistry', price: 480, sampleType: 'Serum', unit: 'U/L', referenceText: '0 - 25 U/L', minVal: 0, maxVal: 25 },
  { id: 'BIO-034', code: 'IRON', name: 'Serum Iron', department: 'Biochemistry', price: 320, sampleType: 'Serum', unit: 'µg/dL', referenceText: '60 - 170 µg/dL', minVal: 60, maxVal: 170 },
  { id: 'BIO-035', code: 'TIBC', name: 'Total Iron Binding Capacity (TIBC)', department: 'Biochemistry', price: 350, sampleType: 'Serum', unit: 'µg/dL', referenceText: '250 - 450 µg/dL', minVal: 250, maxVal: 450 },
  { id: 'BIO-036', code: 'FERR', name: 'Serum Ferritin', department: 'Biochemistry', price: 550, sampleType: 'Serum', unit: 'ng/mL', referenceText: '30 - 300 ng/mL', minVal: 30, maxVal: 300 },
  { id: 'BIO-037', code: 'MICROALB', name: 'Urine Microalbumin (Spot)', department: 'Biochemistry', price: 450, sampleType: 'Urine Spot', unit: 'mg/L', referenceText: '< 30 mg/L', minVal: 0, maxVal: 30 },
  { id: 'BIO-038', code: 'ACR', name: 'Urine Albumin-to-Creatinine Ratio (uACR)', department: 'Biochemistry', price: 550, sampleType: 'Urine Spot', unit: 'mg/g', referenceText: '< 30 mg/g', minVal: 0, maxVal: 30 },
  { id: 'VIT-004', code: 'PHOS', name: 'Serum Phosphorus (Inorganic)', department: 'Vitamins & Minerals', price: 180, sampleType: 'Serum', unit: 'mg/dL', referenceText: '2.5 - 4.5 mg/dL', minVal: 2.5, maxVal: 4.5 },
  { id: 'VIT-005', code: 'MG', name: 'Serum Magnesium', department: 'Vitamins & Minerals', price: 320, sampleType: 'Serum', unit: 'mg/dL', referenceText: '1.7 - 2.4 mg/dL', minVal: 1.7, maxVal: 2.4 },
  { id: 'VIT-006', code: 'FOLATE', name: 'Serum Folic Acid (Vitamin B9)', department: 'Vitamins & Minerals', price: 750, sampleType: 'Serum', unit: 'ng/mL', referenceText: '3.0 - 17.0 ng/mL', minVal: 3.0, maxVal: 17.0 },
  { id: 'HOR-003', code: 'FT3', name: 'Free T3 (FT3)', department: 'Hormones & Endocrinology', price: 320, sampleType: 'Serum', unit: 'pg/mL', referenceText: '2.0 - 4.4 pg/mL', minVal: 2.0, maxVal: 4.4 },
  { id: 'HOR-004', code: 'FT4', name: 'Free T4 (FT4)', department: 'Hormones & Endocrinology', price: 320, sampleType: 'Serum', unit: 'ng/dL', referenceText: '0.93 - 1.70 ng/dL', minVal: 0.93, maxVal: 1.7 },
  { id: 'HOR-005', code: 'ATPO', name: 'Anti-TPO Antibody', department: 'Hormones & Endocrinology', price: 850, sampleType: 'Serum', unit: 'IU/mL', referenceText: '< 34 IU/mL', minVal: 0, maxVal: 34 },
  { id: 'HOR-006', code: 'FSH', name: 'Follicle Stimulating Hormone (FSH)', department: 'Hormones & Endocrinology', price: 450, sampleType: 'Serum', unit: 'mIU/mL', referenceText: '1.5 - 12.5 mIU/mL', minVal: 1.5, maxVal: 12.5 },
  { id: 'HOR-007', code: 'LH', name: 'Luteinizing Hormone (LH)', department: 'Hormones & Endocrinology', price: 450, sampleType: 'Serum', unit: 'mIU/mL', referenceText: '1.7 - 12.6 mIU/mL', minVal: 1.7, maxVal: 12.6 },
  { id: 'HOR-008', code: 'PRL', name: 'Serum Prolactin', department: 'Hormones & Endocrinology', price: 450, sampleType: 'Serum', unit: 'ng/mL', referenceText: '4.0 - 23.3 ng/mL', minVal: 4.0, maxVal: 23.3 },
  { id: 'HOR-009', code: 'BHCG', name: 'Beta-hCG (Quantitative)', department: 'Hormones & Endocrinology', price: 550, sampleType: 'Serum', unit: 'mIU/mL', referenceText: 'Non-Pregnant: < 5.0', minVal: 0, maxVal: 5 },
  { id: 'HOR-010', code: 'AMH', name: 'Anti-Mullerian Hormone (AMH)', department: 'Hormones & Endocrinology', price: 1650, sampleType: 'Serum', unit: 'ng/mL', referenceText: '1.0 - 4.0 ng/mL', minVal: 1.0, maxVal: 4.0 },
  { id: 'SER-010', code: 'ASO', name: 'ASO Titre (Anti-Streptolysin O)', department: 'Serology & Immunology', price: 350, sampleType: 'Serum', unit: 'IU/mL', referenceText: '< 200 IU/mL', minVal: 0, maxVal: 200 },
  { id: 'SER-011', code: 'TYPHI-IGM', name: 'Typhidot IgM / IgG Rapid Card', department: 'Serology & Immunology', price: 250, sampleType: 'Serum', unit: '', referenceText: 'Negative' },
  { id: 'SER-012', code: 'CHIK', name: 'Chikungunya IgM Antibody', department: 'Serology & Immunology', price: 550, sampleType: 'Serum', unit: '', referenceText: 'Negative' },
  { id: 'SER-013', code: 'LEPTO', name: 'Leptospira IgM Antibody', department: 'Serology & Immunology', price: 650, sampleType: 'Serum', unit: '', referenceText: 'Negative' },
  { id: 'SER-014', code: 'SCRUB', name: 'Scrub Typhus IgM Antibody', department: 'Serology & Immunology', price: 700, sampleType: 'Serum', unit: '', referenceText: 'Negative' },
  { id: 'SER-015', code: 'IGE', name: 'Serum Total IgE', department: 'Serology & Immunology', price: 650, sampleType: 'Serum', unit: 'IU/mL', referenceText: '< 100 IU/mL', minVal: 0, maxVal: 100 },
  { id: 'PAT-002', code: 'UPT', name: 'Urine Pregnancy Test (UPT)', department: 'Clinical Pathology', price: 100, sampleType: 'Urine', unit: '', referenceText: 'Negative / Positive' },
  { id: 'PAT-003', code: 'STOOL-R', name: 'Stool Routine & Microscopy', department: 'Clinical Pathology', price: 150, sampleType: 'Stool', unit: '', referenceText: 'No Ova or Cysts Seen' },
  { id: 'PAT-004', code: 'STOOL-OB', name: 'Stool Occult Blood', department: 'Clinical Pathology', price: 150, sampleType: 'Stool', unit: '', referenceText: 'Negative' },
  { id: 'PAT-005', code: 'SEMEN', name: 'Semen Analysis (Complete)', department: 'Clinical Pathology', price: 350, sampleType: 'Semen', unit: 'million/mL', referenceText: 'Count >= 15M/mL | Motility >= 40%' },
  { id: 'MIC-001', code: 'URINE-CS', name: 'Urine Culture & Sensitivity', department: 'Microbiology', price: 450, sampleType: 'Sterile Urine', unit: '', referenceText: 'No Significant Growth' },
  { id: 'MIC-002', code: 'BLOOD-CS', name: 'Blood Culture & Sensitivity', department: 'Microbiology', price: 850, sampleType: 'Blood Culture Bottle', unit: '', referenceText: 'No Growth After 5 Days' },
  { id: 'MIC-003', code: 'PUS-CS', name: 'Pus / Swab Culture & Sensitivity', department: 'Microbiology', price: 500, sampleType: 'Pus / Swab', unit: '', referenceText: 'No Pathogenic Growth' },
  { id: 'MIC-004', code: 'AFB', name: 'Sputum for AFB (ZN Stain)', department: 'Microbiology', price: 150, sampleType: 'Sputum', unit: '', referenceText: 'Negative for AFB' },
  { id: 'CAR-002', code: 'HSCRP', name: 'High-Sensitivity CRP (hs-CRP)', department: 'Cardiac & Tumor Markers', price: 550, sampleType: 'Serum', unit: 'mg/L', referenceText: 'Low Risk: < 1.0 mg/L', minVal: 0, maxVal: 1.0 },
  { id: 'CAR-003', code: 'PSA-T', name: 'Prostate Specific Antigen (Total PSA)', department: 'Cardiac & Tumor Markers', price: 650, sampleType: 'Serum', unit: 'ng/mL', referenceText: '< 4.0 ng/mL', minVal: 0, maxVal: 4.0 },
  { id: 'CAR-004', code: 'CA125', name: 'CA-125 (Ovarian Marker)', department: 'Cardiac & Tumor Markers', price: 850, sampleType: 'Serum', unit: 'U/mL', referenceText: '< 35 U/mL', minVal: 0, maxVal: 35 },
  { id: 'CAR-005', code: 'PCT', name: 'Serum Procalcitonin (Sepsis)', department: 'Cardiac & Tumor Markers', price: 1650, sampleType: 'Serum', unit: 'ng/mL', referenceText: '< 0.05 ng/mL', minVal: 0, maxVal: 0.05 },
];

const EXTRA_TEST_NAMES: string[] = [
  'Allergy - Cow Milk (IgE)', 'Allergy - Egg White (IgE)', 'Allergy - Egg Yolk (IgE)', 'Allergy - Peanut (IgE)',
  'Allergy - Soybean (IgE)', 'Allergy - Wheat Flour (IgE)', 'Allergy - Rice (IgE)', 'Allergy - Almond (IgE)',
  'Allergy - Cashew Nut (IgE)', 'Allergy - Walnut (IgE)', 'Allergy - Pistachio (IgE)', 'Allergy - Hazelnut (IgE)',
  'Allergy - Shrimp / Prawn (IgE)', 'Allergy - Crab (IgE)', 'Allergy - Fish (IgE)', 'Allergy - Chicken (IgE)',
  'Allergy - Mutton (IgE)', 'Allergy - Tomato (IgE)', 'Allergy - Brinjal (IgE)', 'Allergy - Potato (IgE)',
  'Allergy - Onion (IgE)', 'Allergy - Garlic (IgE)', 'Allergy - Banana (IgE)', 'Allergy - Mango (IgE)',
  'Allergy - Orange (IgE)', 'Allergy - Apple (IgE)', 'Allergy - Pineapple (IgE)', 'Allergy - Strawberry (IgE)',
  'Allergy - Chocolate (IgE)', 'Allergy - Coffee (IgE)', 'Allergy - Tea (IgE)', 'Allergy - Yeast (IgE)',
  'Allergy - House Dust Mite DF (IgE)', 'Allergy - House Dust Mite DP (IgE)', 'Allergy - Cockroach (IgE)',
  'Allergy - Cat Dander (IgE)', 'Allergy - Dog Dander (IgE)', 'Allergy - Pigeon Feathers (IgE)',
  'Allergy - Aspergillus Fumigatus (IgE)', 'Allergy - Alternaria Alternata (IgE)', 'Allergy - Candida Albicans (IgE)',
  'Allergy - Bermuda Grass Pollen (IgE)', 'Allergy - Parthenium Pollen (IgE)', 'Allergy - Latex (IgE)',
  'Urine Drug Screen - Amphetamine', 'Urine Drug Screen - Barbiturates', 'Urine Drug Screen - Benzodiazepines',
  'Urine Drug Screen - Cannabinoids (THC)', 'Urine Drug Screen - Cocaine', 'Urine Drug Screen - Methadone',
  'Urine Drug Screen - Methamphetamine', 'Urine Drug Screen - Morphine / Opiates', 'Urine Drug Screen - TCA',
  'Blood Alcohol (Ethanol) Level', 'Serum Paracetamol Level', 'Serum Salicylate Level',
  'Serum Theophylline Level', 'Serum Methotrexate Level', 'Serum Vancomycin Trough',
  'Serum Gentamicin Level', 'Serum Amikacin Level', 'Serum Sirolimus Level', 'Serum Everolimus Level',
  'Serum Mycophenolate (MPA)', 'PCR - Mycobacterium Tuberculosis', 'PCR - Hepatitis B Qualitative',
  'PCR - Hepatitis C Qualitative', 'PCR - HIV-1 Proviral DNA', 'PCR - CMV Quantitative', 'PCR - EBV Quantitative',
  'PCR - HSV 1 & 2', 'PCR - Chlamydia & Gonorrhea', 'PCR - Trichomonas Vaginalis', 'PCR - Mycoplasma Genitalium',
  'PCR - Ureaplasma Urealyticum', 'PCR - Bordetella Pertussis', 'PCR - Influenza A & B', 'PCR - RSV',
  'PCR - Respiratory 22-Pathogen Panel', 'PCR - Gastrointestinal 22-Pathogen Panel',
  'Genetic - Karyotyping (Blood)', 'Genetic - Y-Chromosome Microdeletion', 'Genetic - MTHFR Mutation',
  'Genetic - Factor V Leiden Mutation', 'Genetic - Prothrombin G20210A', 'Genetic - JAK2 V617F Mutation',
  'Genetic - BCR-ABL Quantitative', 'Genetic - BRCA1 & BRCA2', 'Genetic - Thalassemia Beta Gene',
  'Genetic - SMA (SMN1/SMN2)', 'Genetic - DMD Gene Deletion',
  'Newborn Screening - TSH', 'Newborn Screening - 17-OHP', 'Newborn Screening - G6PD',
  'Newborn Screening - Galactosemia', 'Newborn Screening - PKU', 'Newborn Screening - Biotinidase',
  'Newborn Screening - Extended 7-Panel', 'Newborn Screening - TMS Metabolic Panel',
  '24-Hour Urine Total Protein', '24-Hour Urine Creatinine Clearance', '24-Hour Urine Calcium',
  '24-Hour Urine Uric Acid', '24-Hour Urine Phosphorus', '24-Hour Urine Sodium', '24-Hour Urine Potassium',
  '24-Hour Urine Chloride', '24-Hour Urine Magnesium', '24-Hour Urine Oxalate', '24-Hour Urine Citrate',
  '24-Hour Urine VMA', '24-Hour Urine Metanephrines', '24-Hour Urine Free Cortisol', '24-Hour Urine Microalbumin',
  'Serum Cystatin C', 'eGFR by Cystatin C', 'NGAL (Kidney Injury)', 'KIM-1 (Kidney Injury)',
  'Anti-PLA2R Antibody', 'Anti-GBM Antibody', 'Serum Protein Electrophoresis (SPEP)',
  'Urine Protein Electrophoresis', 'Immunofixation Electrophoresis', 'Free Light Chains Kappa/Lambda',
  'Serum Beta-2 Microglobulin', 'Serum Haptoglobin', 'Serum Prealbumin', 'Serum Alpha-1 Antitrypsin',
  'Serum Ceruloplasmin', 'Serum Copper', 'Serum Zinc', 'Serum Lead', 'Serum Mercury', 'Serum Arsenic',
  'Serum Cadmium', 'Serum Chromium', 'Serum Manganese', 'Serum Cobalt', 'Serum Nickel', 'Serum Iodine',
  'Serum Vitamin B1 (Thiamine)', 'Serum Vitamin B2 (Riboflavin)', 'Serum Vitamin B6 (Pyridoxine)',
  'Serum Vitamin C (Ascorbic Acid)', 'Serum Vitamin E (Tocopherol)', 'Serum Vitamin A (Retinol)',
  'Serum Vitamin K1', '1,25-Dihydroxy Vitamin D', 'Bone Specific Alkaline Phosphatase', 'Osteocalcin',
  'Beta-CrossLaps (CTX)', 'P1NP Bone Marker', 'Reverse T3 (rT3)', 'Thyroxine Binding Globulin (TBG)',
  'Anti-Thyroglobulin (Anti-TG)', 'Serum Thyroglobulin', 'TSH Receptor Antibody (TRAb)',
  'Estradiol (E2)', 'Progesterone', 'Testosterone Total', 'Free Testosterone', 'Free Androgen Index',
  'SHBG', '17-Hydroxyprogesterone', 'Androstenedione', 'DHEA-Sulphate (DHEA-S)', 'Inhibin A', 'Inhibin B',
  'Serum Cortisol (8 AM)', 'Serum Cortisol (4 PM)', 'Salivary Cortisol (Late Night)', 'ACTH',
  'Plasma Renin Activity', 'Serum Aldosterone', 'Growth Hormone (hGH)', 'IGF-1', 'Serum Insulin (Fasting)',
  'Serum Insulin (PP)', 'C-Peptide', 'HOMA-IR Index', 'Glucagon', 'Melatonin',
  'ANA Screening', 'ANA Profile (ENA Blot)', 'Anti-dsDNA Antibody', 'Anti-CCP Antibody', 'HLA-B27',
  'c-ANCA (PR3)', 'p-ANCA (MPO)', 'Anti-Smooth Muscle (ASMA)', 'Anti-Mitochondrial (AMA)', 'Anti-LKM1',
  'Tissue Transglutaminase (tTG IgA)', 'Tissue Transglutaminase (tTG IgG)', 'Anti-Gliadin IgA/IgG',
  'Anti-Intrinsic Factor', 'Anti-Parietal Cell', 'Anti-Aquaporin-4 (NMO)', 'Anti-MOG Antibody',
  'Anti-AChR (Myasthenia)', 'Anti-MuSK Antibody', 'Anti-Jo-1', 'Anti-Scl-70', 'Anti-Centromere',
  'Anti-Ro (SS-A) & Anti-La (SS-B)', 'Anti-Sm Antibody', 'Anti-RNP Antibody', 'Anti-Histone Antibody',
  'Complement C3', 'Complement C4', 'CH50 Complement', 'Serum IgG', 'Serum IgA', 'Serum IgM',
  'IgG Subclasses (IgG1-4)', 'Cryoglobulins', 'Cold Agglutinin Titre', 'Serum Viscosity',
  'HAV IgM', 'HEV IgM', 'HBeAg', 'Anti-HBs Quantitative', 'Anti-HBc Total', 'Anti-HBc IgM',
  'HBV DNA Viral Load PCR', 'HCV RNA Viral Load PCR', 'HIV-1 RNA Viral Load PCR', 'Dengue RT-PCR',
  'Chikungunya RT-PCR', 'H1N1 RT-PCR', 'HPV High-Risk PCR', 'TORCH IgM Panel', 'TORCH IgG & IgM Panel',
  'Toxoplasma IgM', 'Rubella IgM', 'CMV IgM', 'HSV 1 & 2 IgM', 'Mumps IgM / IgG', 'Measles IgM / IgG',
  'Varicella Zoster IgM / IgG', 'EBV VCA IgM / IgG', 'Parvovirus B19 IgM / IgG',
  'Mycoplasma Pneumoniae IgM', 'Chlamydia Trachomatis IgM / IgG', 'TPHA', 'Brucella Agglutination',
  'Weil-Felix Test', 'Japanese Encephalitis IgM', 'West Nile Virus IgM', 'Rabies Antibody Titre',
  'Tetanus Antitoxin', 'Diphtheria Antitoxin', 'Pertussis IgG / IgA', 'H. Pylori IgG / Stool Ag',
  'Entamoeba Histolytica IgG', 'Echinococcus IgG', 'Cysticercosis IgG', 'Filariasis Card',
  'Leishmania rK39 Card', 'Rickettsia Typhi IgM', 'Q Fever IgM / IgG', 'Lyme Disease IgM / IgG',
  'Legionella Urinary Ag', 'S. Pneumoniae Urinary Ag', 'Cryptococcal Antigen (CrAg)',
  'Aspergillus Galactomannan', 'Beta-D-Glucan', 'Candida Mannan Ag', 'C. Difficile Toxin A & B',
  'Rotavirus Stool Ag', 'Adenovirus Stool Ag', 'Giardia Lamblia Stool Ag', 'Cryptosporidium Stool Ag',
  'Sputum Culture & Sensitivity', 'Throat Swab Culture & Sensitivity', 'High Vaginal Swab Culture',
  'Ear Swab Culture & Sensitivity', 'Eye Swab Culture & Sensitivity', 'Nasal Swab Culture (MRSA)',
  'Semen Culture & Sensitivity', 'CSF Culture & Sensitivity', 'Pleural Fluid Culture',
  'Ascitic Fluid Culture', 'ET Tip Culture', 'Catheter Tip Culture', 'AFB MGIT Liquid Culture',
  'Gram Stain', 'KOH Mount', 'Fungal Culture & Sensitivity', 'GeneXpert MTB/RIF',
  'Albert Stain', 'India Ink Prep', 'Modified ZN Stain', 'Slit Skin Smear (Leprae)',
  'Dark Field Microscopy', 'Tzanck Smear', 'Giemsa Stain', 'Leishman Stain', 'PAS Stain',
  'Prussian Blue Iron Stain', 'Water Bacteriological Analysis', 'OT Swab Sterility Culture',
  'Autoclave Spore Strip Test', 'Endoscope Rinse Culture', 'Urine Cytology', 'Sputum Cytology',
  'FNAC Cytology', 'Pap Smear Conventional', 'Pap Smear LBC', 'Histopathology Small Biopsy',
  'Histopathology Medium Specimen', 'Histopathology Large Specimen', 'CSF Routine & Microscopy',
  'Pleural Fluid Routine', 'Ascitic Fluid Routine', 'Synovial Fluid Analysis', 'Mantoux Test',
  'Stool Reducing Substances', 'Stool pH & Sugars', 'Stool Hanging Drop', 'Urine Ketone Bodies',
  'Urine Bile Salts & Pigments', 'Urine Bence Jones Protein', 'Urine Porphobilinogen',
  'Urine Myoglobin', 'Urine Hemoglobin', 'Urine Chyle', 'Urine Eosinophils', 'Urine Osmolality',
  'Serum Osmolality', 'Urine Sodium (Spot)', 'Urine Potassium (Spot)', 'Urine Chloride (Spot)',
  'Urine Calcium/Creatinine Ratio', 'Urine Uric Acid/Creatinine Ratio', 'Urine Protein/Creatinine Ratio',
  'Sweat Chloride Test', 'Stool Elastase-1', 'Stool Calprotectin', 'Stool Lactoferrin',
  'Urea Breath Test', 'Serum Pepsinogen I & II', 'Serum Gastrin', 'Serum Lipoprotein (a)',
  'Apolipoprotein A1', 'Apolipoprotein B', 'Serum Homocysteine', 'hs-CRP', 'Troponin-T',
  'NT-proBNP', 'Serum Myoglobin', 'CPK Total', 'Serum Aldolase', 'Serum Cholinesterase',
  'Serum ACE', 'Acid Phosphatase Total', 'Prostatic Acid Phosphatase', 'Plasma Ammonia',
  'Plasma Lactate', 'Serum Fructosamine', '1,5-Anhydroglucitol', 'Beta-Hydroxybutyrate',
  'Free Fatty Acids (NEFA)', 'Total & Free Carnitine', 'Serum Coenzyme Q10', 'Serum Beta-Carotene',
  'Serum Erythropoietin', 'Factor VIII Assay', 'Factor IX Assay', 'Von Willebrand Factor',
  'Antithrombin III', 'Protein C Activity', 'Protein S Activity', 'Lupus Anticoagulant',
  'Anti-Cardiolipin IgG', 'Anti-Cardiolipin IgM', 'Anti-Beta-2 Glycoprotein I', 'Thrombin Time (TT)',
  'Fibrin Degradation Products (FDP)', 'Bleeding Time & Clotting Time', 'Reticulocyte Production Index',
  'HbF (Fetal Hemoglobin)', 'HbA2 Quantitative', 'Bone Marrow Aspiration', 'Bone Marrow Biopsy',
  'CD4 / CD8 T-Cell Count', 'Flow Cytometry Leukemia Panel', 'Mean Platelet Volume (MPV)',
  'Platelet Distribution Width (PDW)', 'Red Cell Distribution Width (RDW-CV)', 'Immature Platelet Fraction',
  'Nucleated RBC Count', 'Heinz Bodies Stain', 'CD55 & CD59 Flow Cytometry', 'Platelet Aggregation',
  'Direct Coombs Test (DCT)', 'Indirect Coombs Test (ICT)', 'LE Cell Phenomenon', 'Osmotic Fragility',
  'Total & Differential WBC (TC/DC)', 'Diabetic Profile Basic', 'Diabetic Profile Advanced',
  'Hypertension Profile', 'Fever Profile Basic', 'Fever Profile Advance', 'Anemia Profile Basic',
  'Anemia Profile Comprehensive', 'Antenatal Profile (ANC)', 'Pre-Operative Surgical Profile',
  'Infertility Profile Female', 'Infertility Profile Male', 'Arthritis & Joint Pain Profile',
  'Bone Health Profile', 'Cardiac Risk Profile', 'Liver & Jaundice Mini Panel',
  'PCOD / PCOS Hormone Panel', 'Dual Marker Screening', 'Triple Marker Screening', 'Quadruple Marker Screening',
  'Allergy Food Panel', 'Allergy Inhalant Panel', 'Allergy Comprehensive Panel', 'Urine 10-Drug Panel',
  'Serum Lactate/Pyruvate Ratio', 'Serum Pyruvate', 'Serum Leptin', 'Adiponectin', 'Resistin',
  'Ghrelin', 'Proinsulin', 'QUICKI Index', 'Oxidized LDL', 'Lp-PLA2', 'Myeloperoxidase',
  'Total Antioxidant Status', 'Superoxide Dismutase', 'Glutathione Peroxidase', 'Malondialdehyde',
  'Immature Granulocyte Count', 'Reticulocyte Hemoglobin (CHr)', 'Factor II Assay', 'Factor V Assay',
  'Factor VII Assay', 'Factor X Assay', 'Factor XI Assay', 'Factor XII Assay', 'Factor XIII Screening',
  'ADAMTS13 Activity', 'Heparin Anti-Xa', 'Reptilase Time', 'Euglobulin Clot Lysis', 'Clot Retraction',
  'Plasminogen Activity', 'Alpha-2 Antiplasmin', 'Typhidot IgM ELISA', 'Dengue NS1 ELISA',
  'Dengue IgM ELISA', 'Dengue IgG ELISA', 'Chikungunya IgM ELISA', 'Zika Virus RT-PCR',
  'Yellow Fever IgM', 'Norovirus RT-PCR', 'Adenovirus Stool RT-PCR', 'Pneumocystis Jirovecii PCR',
  'Stool Fat Globules', 'Semen Fructose', 'Semen MAR Test', 'Semen DNA Fragmentation',
  'Post-Coital Test', 'Cervical Mucus Fern Test', 'Vaginal Wet Mount', 'Gall Stone Analysis',
  'Kidney Stone FTIR Analysis', 'Serum VEGF', 'Serum TGF-Beta 1', 'Serum TNF-Alpha',
  'Interleukin-1 Beta', 'Interleukin-6', 'Interleukin-10', 'Interferon Gamma', 'Galectin-3',
  'Soluble ST2', 'Copeptin', 'PlGF', 'sFlt-1 / PlGF Ratio', 'PAPP-A', 'Free Beta-hCG',
  'Unconjugated Estriol', 'Fetal Fibronectin', 'Amniotic Fluid L/S Ratio', 'Anti-GAD 65',
  'Anti-Insulin Antibody', 'Macroprolactin', 'Bioavailable Testosterone', 'Dihydrotestosterone',
  'Estrone (E1)', 'Estriol (E3)', 'Kisspeptin', 'Catecholamines Plasma', 'Serum Serotonin',
  '5-HIAA Serum', 'Chromogranin A', 'Chromogranin B', 'Pancreatic Polypeptide', 'VIP',
  'Somatostatin', 'Anti-Saccharomyces (ASCA)', 'Anti-Enterocyte', 'Anti-Endomysial (EMA)',
  'Anti-DGP IgA/IgG', 'HLA-DQ2 / DQ8', 'Anti-NMDA Receptor', 'Anti-VGKC', 'Anti-DFS70',
  'Serum Free Kappa Light Chain', 'Serum Free Lambda Light Chain', 'Urine Free Kappa & Lambda',
  'Angiopoietin-2', 'Serum Thallium', 'Serum Bismuth', 'Serum Fluoride', 'Serum Selenium',
  'Serum Vitamin B3', 'Serum Vitamin B5', 'Serum Vitamin B7', 'Plasma Amino Acids',
  'Urine Organic Acids', 'Urine MPS Screen', 'Stool Alpha-1 Antitrypsin', 'Urine Deoxypyridinoline',
  'Urine N-Telopeptide', '25-OH Vit D2 & D3', 'Calcitriol (1,25-OH Vit D)', 'Free T3/T4 Ratio',
  'TSH Dilution Study', 'Stool Occult Blood Repeat', 'Urine Albumin Spot', 'Serum Magnesium Repeat',
  'Serum Phosphorus Repeat', 'Serum Uric Acid Repeat', 'Serum Creatinine Repeat', 'Blood Urea Repeat',
  'Total Bilirubin Repeat', 'Direct Bilirubin Repeat', 'SGOT Repeat', 'SGPT Repeat',
  'Alkaline Phosphatase Repeat', 'Total Protein Repeat', 'Serum Albumin Repeat', 'Total Cholesterol Repeat',
  'Triglycerides Repeat', 'HDL Cholesterol Repeat', 'LDL Cholesterol Repeat', 'Sodium Repeat',
  'Potassium Repeat', 'Chloride Repeat', 'Calcium Repeat', 'Hemoglobin Repeat', 'Platelet Count Repeat',
  'ESR Repeat', 'TSH Repeat', 'HbA1c Repeat', 'CRP Quantitative Repeat', 'Widal Repeat',
  'Urine Routine Repeat', 'Vitamin D Repeat', 'Vitamin B12 Repeat', 'PT / INR Repeat',
];

const EXPANDED_TESTS: DiagnosticTestItem[] = (() => {
  const result: DiagnosticTestItem[] = EXTENDED_TEST_DEFINITIONS.map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    department: item.department,
    price: item.price,
    sampleType: item.sampleType,
    tatHours: 4,
    parameters: [
      {
        id: `${item.id.toLowerCase()}-p1`,
        name: item.name,
        unit: item.unit,
        maleMin: item.minVal,
        maleMax: item.maxVal,
        femaleMin: item.minVal,
        femaleMax: item.maxVal,
        referenceText: item.referenceText,
      },
    ],
  }));

  EXTRA_TEST_NAMES.forEach((testName, index) => {
    const num = 2000 + index;
    let dept = 'Biochemistry';
    let price = 650;
    let unit = '';
    let ref = 'Within Reference Range';

    if (testName.startsWith('Allergy -')) {
      dept = 'Serology & Immunology';
      price = 600;
      unit = 'kUA/L';
      ref = '< 0.35 kUA/L';
    } else if (
      testName.startsWith('Urine Drug') ||
      testName.includes('Level') ||
      testName.includes('Trough') ||
      testName.includes('Alcohol')
    ) {
      dept = 'Biochemistry';
      price = 950;
      unit = 'ng/mL';
      ref = 'Negative / Therapeutic';
    } else if (testName.startsWith('PCR -') || testName.startsWith('Genetic -')) {
      dept = 'Microbiology';
      price = 2200;
      unit = '';
      ref = 'Not Detected / Normal';
    } else if (
      testName.includes('Culture') ||
      testName.includes('Stain') ||
      testName.includes('Mount') ||
      testName.includes('GeneXpert') ||
      testName.includes('Water') ||
      testName.includes('Swab') ||
      testName.includes('Autoclave') ||
      testName.includes('Smear')
    ) {
      dept = 'Microbiology';
      price = 500;
      unit = '';
      ref = 'No Pathogenic Growth';
    } else if (
      testName.includes('Urine') ||
      testName.includes('Stool') ||
      testName.includes('Semen') ||
      testName.includes('Cytology') ||
      testName.includes('Pap') ||
      testName.includes('Histopathology') ||
      testName.includes('Fluid') ||
      testName.includes('Mantoux') ||
      testName.includes('Stone')
    ) {
      dept = 'Clinical Pathology';
      price = 350;
      unit = '';
      ref = 'Normal';
    } else if (
      testName.includes('Factor') ||
      testName.includes('Clot') ||
      testName.includes('Bleeding') ||
      testName.includes('Antithrombin') ||
      testName.includes('Protein C') ||
      testName.includes('Protein S') ||
      testName.includes('Lupus') ||
      testName.includes('Cardiolipin') ||
      testName.includes('Glycoprotein') ||
      testName.includes('Thrombin') ||
      testName.includes('Fibrin') ||
      testName.includes('Plasminogen') ||
      testName.includes('ADAMTS13') ||
      testName.includes('Heparin') ||
      testName.includes('Reptilase') ||
      testName.includes('PT / INR')
    ) {
      dept = 'Coagulation';
      price = 1100;
      unit = '%';
      ref = 'Normal Coagulation';
    } else if (
      testName.includes('Vitamin') ||
      testName.includes('Lead') ||
      testName.includes('Mercury') ||
      testName.includes('Arsenic') ||
      testName.includes('Cadmium') ||
      testName.includes('Chromium') ||
      testName.includes('Manganese') ||
      testName.includes('Cobalt') ||
      testName.includes('Nickel') ||
      testName.includes('Iodine') ||
      testName.includes('Thallium') ||
      testName.includes('Bismuth') ||
      testName.includes('Fluoride') ||
      testName.includes('Selenium') ||
      testName.includes('Bone') ||
      testName.includes('Osteocalcin') ||
      testName.includes('CrossLaps') ||
      testName.includes('P1NP') ||
      testName.includes('Magnesium') ||
      testName.includes('Phosphorus') ||
      testName.includes('Calcium')
    ) {
      dept = 'Vitamins & Minerals';
      price = 950;
      unit = '';
      ref = 'Within Reference Range';
    } else if (
      testName.includes('T3') ||
      testName.includes('T4') ||
      testName.includes('TSH') ||
      testName.includes('Testosterone') ||
      testName.includes('Cortisol') ||
      testName.includes('Estriol') ||
      testName.includes('Estrone') ||
      testName.includes('Estradiol') ||
      testName.includes('Progesterone') ||
      testName.includes('Insulin') ||
      testName.includes('HOMA') ||
      testName.includes('QUICKI') ||
      testName.includes('Glucagon') ||
      testName.includes('Melatonin') ||
      testName.includes('Inhibin') ||
      testName.includes('SHBG') ||
      testName.includes('ACTH') ||
      testName.includes('Renin') ||
      testName.includes('Aldosterone') ||
      testName.includes('Growth Hormone') ||
      testName.includes('IGF-1') ||
      testName.includes('C-Peptide') ||
      testName.includes('Leptin') ||
      testName.includes('Adiponectin') ||
      testName.includes('Ghrelin') ||
      testName.includes('PCOD') ||
      testName.includes('Marker Screening')
    ) {
      dept = 'Hormones & Endocrinology';
      price = 850;
      unit = '';
      ref = 'See Age/Gender Range';
    } else if (
      testName.includes('Platelet') ||
      testName.includes('Reticulocyte') ||
      testName.includes('Granulocyte') ||
      testName.includes('NRBC') ||
      testName.includes('Heinz') ||
      testName.includes('CD55') ||
      testName.includes('Coombs') ||
      testName.includes('LE Cell') ||
      testName.includes('Fragility') ||
      testName.includes('WBC') ||
      testName.includes('Bone Marrow') ||
      testName.includes('CD4') ||
      testName.includes('Flow Cytometry') ||
      testName.includes('HbF') ||
      testName.includes('HbA2') ||
      testName.includes('Hemoglobin') ||
      testName.includes('ESR')
    ) {
      dept = 'Hematology';
      price = 350;
      unit = '';
      ref = 'Normal';
    } else if (
      testName.includes('CRP') ||
      testName.includes('Troponin') ||
      testName.includes('NT-proBNP') ||
      testName.includes('Myoglobin') ||
      testName.includes('CPK') ||
      testName.includes('Lipoprotein') ||
      testName.includes('Apolipoprotein') ||
      testName.includes('Homocysteine') ||
      testName.includes('LDL') ||
      testName.includes('Lp-PLA2') ||
      testName.includes('Myeloperoxidase') ||
      testName.includes('ST2') ||
      testName.includes('Copeptin') ||
      testName.includes('Galectin')
    ) {
      dept = 'Cardiac & Tumor Markers';
      price = 750;
      unit = '';
      ref = 'Within Reference Range';
    } else if (
      testName.includes('ANA') ||
      testName.includes('Anti-') ||
      testName.includes('HLA-') ||
      testName.includes('ANCA') ||
      testName.includes('Complement') ||
      testName.includes('IgG') ||
      testName.includes('IgA') ||
      testName.includes('IgM') ||
      testName.includes('Cryoglobulins') ||
      testName.includes('Agglutinin') ||
      testName.includes('HAV') ||
      testName.includes('HEV') ||
      testName.includes('HBeAg') ||
      testName.includes('HBc') ||
      testName.includes('HBs') ||
      testName.includes('TORCH') ||
      testName.includes('Toxoplasma') ||
      testName.includes('Rubella') ||
      testName.includes('CMV') ||
      testName.includes('HSV') ||
      testName.includes('Mumps') ||
      testName.includes('Measles') ||
      testName.includes('Varicella') ||
      testName.includes('EBV') ||
      testName.includes('Parvovirus') ||
      testName.includes('Mycoplasma') ||
      testName.includes('Chlamydia') ||
      testName.includes('TPHA') ||
      testName.includes('Brucella') ||
      testName.includes('Weil-Felix') ||
      testName.includes('Encephalitis') ||
      testName.includes('West Nile') ||
      testName.includes('Rabies') ||
      testName.includes('Tetanus') ||
      testName.includes('Diphtheria') ||
      testName.includes('Pertussis') ||
      testName.includes('Pylori') ||
      testName.includes('Entamoeba') ||
      testName.includes('Echinococcus') ||
      testName.includes('Cysticercosis') ||
      testName.includes('Filariasis') ||
      testName.includes('Leishmania') ||
      testName.includes('Rickettsia') ||
      testName.includes('Q Fever') ||
      testName.includes('Lyme') ||
      testName.includes('Legionella') ||
      testName.includes('Pneumoniae') ||
      testName.includes('Cryptococcal') ||
      testName.includes('Aspergillus') ||
      testName.includes('Beta-D-Glucan') ||
      testName.includes('Candida') ||
      testName.includes('Difficile') ||
      testName.includes('Rotavirus') ||
      testName.includes('Adenovirus') ||
      testName.includes('Giardia') ||
      testName.includes('Cryptosporidium') ||
      testName.includes('Widal')
    ) {
      dept = 'Serology & Immunology';
      price = 650;
      unit = '';
      ref = 'Non-Reactive / Negative';
    }

    result.push({
      id: `TST-${num}`,
      code: `T${num}`,
      name: testName,
      department: dept,
      price,
      sampleType:
        dept === 'Clinical Pathology'
          ? 'Urine / Stool / Fluid'
          : dept === 'Microbiology'
          ? 'Swab / Sample'
          : 'Serum / Blood',
      tatHours: 6,
      parameters: [
        {
          id: `tst-${num}-p1`,
          name: testName,
          unit,
          referenceText: ref,
        },
      ],
    });
  });

  return result;
})();

export const ALL_DIAGNOSTIC_TESTS: DiagnosticTestItem[] = [
  ...CORE_DIAGNOSTIC_TESTS,
  ...EXPANDED_TESTS,
];

export const MASTER_HEALTH_PACKAGES: MasterHealthPackage[] = [
  {
    id: 'PKG-BASIC',
    code: 'PKG-BASIC',
    name: 'Master Basic Health Checkup (32 Parameters)',
    description: 'CBC, FBS, Lipid Profile, Creatinine, SGOT, SGPT, TSH, Urine Routine',
    mrp: 1850,
    offerPrice: 999,
    testCodes: ['CBC', 'FBS', 'LIPID', 'CREAT', 'SGOT', 'SGPT', 'TSH', 'URINE'],
  },
  {
    id: 'PKG-EXEC',
    code: 'PKG-EXEC',
    name: 'Master Executive Full Body Checkup (58 Parameters)',
    description:
      'CBC, ESR, FBS, HbA1c, LFT, KFT, Lipid Profile, Thyroid (T3/T4/TSH), Calcium, Uric Acid, Urine Routine',
    mrp: 3400,
    offerPrice: 1799,
    testCodes: ['CBC', 'ESR', 'FBS', 'HBA1C', 'LFT', 'KFT', 'LIPID', 'TFT', 'CALC', 'URIC', 'URINE'],
  },
  {
    id: 'PKG-COMP',
    code: 'PKG-COMP',
    name: 'Master Platinum Comprehensive Checkup (65+ Parameters)',
    description:
      'CBC, ESR, FBS, PPBS, HbA1c, LFT, KFT, Lipid, Thyroid, Vitamin D, Vitamin B12, Calcium, CRP, Urine',
    mrp: 5400,
    offerPrice: 2699,
    testCodes: [
      'CBC',
      'ESR',
      'FBS',
      'PPBS',
      'HBA1C',
      'LFT',
      'KFT',
      'LIPID',
      'TFT',
      'VITD',
      'VITB12',
      'CALC',
      'CRP',
      'URINE',
    ],
  },
  {
    id: 'PKG-DIAB',
    code: 'PKG-DIAB',
    name: 'Master Diabetes & Kidney Care Package',
    description: 'FBS, PPBS, HbA1c, KFT, Lipid Profile, Urine Routine',
    mrp: 1950,
    offerPrice: 1199,
    testCodes: ['FBS', 'PPBS', 'HBA1C', 'KFT', 'LIPID', 'URINE'],
  },
  {
    id: 'PKG-FEVER',
    code: 'PKG-FEVER',
    name: 'Master Fever & Infection Care Package',
    description: 'CBC, ESR, Widal, Dengue Profile (NS1/IgG/IgM), Malaria, CRP, Urine Routine',
    mrp: 1950,
    offerPrice: 1150,
    testCodes: ['CBC', 'ESR', 'WIDAL', 'DENGUE', 'MP', 'CRP', 'URINE'],
  },
];

export function evaluateParameterFlag(
  rawValue: string | number | undefined | null,
  param: TestParameter,
  gender?: string,
  ageYears?: number
): 'N' | 'H' | 'L' | 'CRIT_H' | 'CRIT_L' | 'POS' {
  if (rawValue === undefined || rawValue === null) return 'N';
  const cleaned = String(rawValue).trim();
  if (!cleaned) return 'N';

  const upper = cleaned.toUpperCase();
  const isPositiveOrReactive =
    upper === 'POSITIVE' ||
    upper === 'REACTIVE' ||
    upper === 'PRESENT' ||
    upper === 'DETECTED' ||
    (upper.includes('POSITIVE') && !upper.startsWith('NON')) ||
    (upper.includes('REACTIVE') && !upper.startsWith('NON'));

  if (isPositiveOrReactive) return 'POS';

  const normalizedNumStr = cleaned.replace(/,/g, '.');
  let num = Number(normalizedNumStr);
  if (Number.isNaN(num)) {
    const match = normalizedNumStr.match(/-?\d+(\.\d+)?/);
    if (!match) return 'N';
    num = Number(match[0]);
  }
  if (Number.isNaN(num)) return 'N';

  if (param.criticalLow !== undefined && num <= param.criticalLow) return 'CRIT_L';
  if (param.criticalHigh !== undefined && num >= param.criticalHigh) return 'CRIT_H';

  const g = (gender || '').toLowerCase();
  let min = param.maleMin;
  let max = param.maleMax;

  if (
    ageYears !== undefined &&
    ageYears < 14 &&
    param.childMin !== undefined &&
    param.childMax !== undefined
  ) {
    min = param.childMin;
    max = param.childMax;
  } else if (g.startsWith('f') && param.femaleMin !== undefined && param.femaleMax !== undefined) {
    min = param.femaleMin;
    max = param.femaleMax;
  }

  if (min !== undefined && num < min) return 'L';
  if (max !== undefined && num > max) return 'H';
  return 'N';
}