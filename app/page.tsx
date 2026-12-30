"use client";

import React from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Barcode,
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  Cpu,
  FileDown,
  FileText,
  Headphones,
  LockKeyhole,
  Mail,
  Microscope,
  TestTube,
  FlaskConical,
  MapPin,
  Menu,
  MessageCircle,
  Monitor,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Settings,
  Stethoscope,
  Users,
  X,
} from "lucide-react";

const CONFIG = {
  name: "DRN DIGITAL LAB",
  tagline: "Laboratory Management Software",
  whatsapp: "919845980908",
  phone: "+91 98459 80908",
  email: "rajendrad181996@gmail.com",
  address: "JTS Complex, Near Post Office, MM Hills Main Road, Cowdalli - 571320, Karnataka",
};

const whatsappLink = (message: string) =>
  `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(message)}`;

const simpleFeatures = [
  "Patient registration and management",
  "Department-wise test entry",
  "A4 and A5 bill generation and download",
  "PDF reports with or without letterhead",
  "One-tap WhatsApp report sharing",
  "Barcode and sample-label download",
  "QR-enabled report verification",
  "Age- and gender-based reference ranges",
  "Daily patient and billing records",
];

const proFeatures = [
  "Everything included in Simple Lab",
  "Access for up to 3 PCs and 2 mobile devices",
  "Unlimited patient entries",
  "B2B partner and collection-centre portal",
  "Multi-branch management capability",
  "Advanced daily and monthly analytics",
  "Role-based staff access",
  "Device-session control",
  "Priority setup and technical support",
];

const capabilities = [
  {
    icon: Users,
    title: "Patient Management",
    description:
      "Organise patient registration, visit details, test orders and previous records in one workflow.",
  },
  {
    icon: ReceiptText,
    title: "Smart Billing",
    description:
      "Prepare professional bills in A4 or A5 format and download or print them when required.",
  },
  {
    icon: FileText,
    title: "PDF Reports",
    description:
      "Generate patient reports with an option to include or exclude your laboratory letterhead.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp Sharing",
    description:
      "Share completed reports with patients through a convenient WhatsApp workflow.",
    featured: true,
  },
  {
    icon: Barcode,
    title: "Barcode & Sample Labels",
    description:
      "Create downloadable barcode labels to support sample identification and tracking.",
  },
  {
    icon: QrCode,
    title: "QR Report Access",
    description:
      "Provide QR-enabled access to reports with a verification workflow.",
  },
  {
    icon: BarChart3,
    title: "Reports & Analytics",
    description:
      "Review daily and monthly billing, patient activity and test-related summaries.",
  },
  {
    icon: Cloud,
    title: "Cloud & Web Access",
    description:
      "Access the system through supported devices with account-based access controls.",
  },
  {
    icon: Cpu,
    title: "Analyzer Integration",
    description:
      "Optional analyzer connectivity for supported laboratory instruments and workflows.",
  },
];

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto mb-8 max-w-2xl text-center">
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">
        {eyebrow}
      </p>
      <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
        {title}
      </h2>
      <p className="mt-4 text-base leading-7 text-slate-200">{description}</p>
    </div>
  );
}


function LabCommandCenter() {
  const bars = [34, 52, 43, 68, 57, 82, 63, 94, 74, 88, 69, 100];
  return (
    <div className="relative mx-auto w-full max-w-[650px] lg:mt-1">
      <div className="absolute -inset-5 rounded-[2.5rem] bg-cyan-400/10 blur-3xl" />
      <div className="mb-2 flex items-center justify-between px-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-cyan-100/70"><span>Product interface preview</span><span>Sample data</span></div>
      <div className="relative overflow-hidden rounded-[1.8rem] border border-cyan-200/40 bg-[#071426] p-3 shadow-[0_30px_90px_rgba(0,0,0,0.55),0_0_45px_rgba(0,190,255,0.18)] sm:p-4">
        <div className="overflow-hidden rounded-[1.25rem] border border-white/10 bg-[#0A1830]">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#0D203D] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 text-white"><Activity size={17}/></span>
              <div>
                <p className="text-xs font-extrabold tracking-wide text-white">DRN DIGITAL LAB</p>
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-400">Laboratory command centre</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-bold text-emerald-300 sm:inline-flex">● PREVIEW</span>
              <span className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,.8)]"/>
            </div>
          </div>

          <div className="grid grid-cols-[54px_1fr] sm:grid-cols-[66px_1fr]">
            <aside className="flex flex-col items-center gap-4 border-r border-white/10 bg-[#08162B] py-5">
              {[Activity, Users, FileText, ReceiptText, BarChart3, Settings].map((Icon, i) => (
                <span key={i} className={`flex h-8 w-8 items-center justify-center rounded-lg ${i === 0 ? "bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-300/25" : "text-slate-500"}`}>
                  <Icon size={15}/>
                </span>
              ))}
            </aside>

            <div className="min-w-0 p-3 sm:p-4">
              <div className="mb-3 flex items-end justify-between">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.17em] text-cyan-300">Overview</p>
                  <h3 className="mt-1 text-sm font-extrabold text-white sm:text-base">Good morning, Lab Admin</h3>
                </div>
                <span className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[8px] text-slate-400">Today ▾</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  {label:"Patients",value:"128",change:"+12.8%",tone:"text-cyan-300",icon:Users},
                  {label:"Tests done",value:"246",change:"+8.4%",tone:"text-violet-300",icon:TestTube},
                  {label:"Collections",value:"₹24.8K",change:"+6.2%",tone:"text-emerald-300",icon:ReceiptText},
                ].map(({label,value,change,tone,icon:Icon})=>(
                  <div key={label} className="rounded-xl border border-white/10 bg-[#10223E] p-2.5 sm:p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[8px] font-semibold text-slate-400 sm:text-[9px]">{label}</span>
                      <Icon size={12} className={tone}/>
                    </div>
                    <p className="mt-2 text-sm font-black text-white sm:text-lg">{value}</p>
                    <p className="mt-1 text-[8px] font-bold text-emerald-300">{change} <span className="font-medium text-slate-500">vs last week</span></p>
                  </div>
                ))}
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-[1.35fr_0.9fr]">
                <div className="rounded-xl border border-white/10 bg-[#10223E] p-3">
                  <div className="flex items-center justify-between">
                    <div><p className="text-[9px] font-bold text-white">Lab activity</p><p className="mt-0.5 text-[8px] text-slate-500">Weekly test volume</p></div>
                    <span className="text-[8px] text-cyan-300">This week</span>
                  </div>
                  <div className="mt-3 flex h-[86px] items-end gap-1.5 border-b border-l border-white/10 px-1 pb-1">
                    {bars.map((h,i)=><div key={i} className="flex-1 rounded-t-[3px] bg-gradient-to-t from-blue-700 to-cyan-300 opacity-90" style={{height:`${h}%`}}/>)}
                  </div>
                  <div className="mt-1.5 flex justify-between text-[7px] text-slate-500"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#10223E] p-3">
                  <p className="text-[9px] font-bold text-white">Test distribution</p>
                  <div className="mt-2 flex items-center justify-center">
                    <div className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full" style={{background:"conic-gradient(#22d3ee 0 38%, #818cf8 38% 66%, #34d399 66% 84%, #fbbf24 84% 100%)"}}>
                      <div className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#10223E] text-center"><span className="text-[8px] font-bold text-white">TEST<br/>MIX</span></div>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[7px] text-slate-400">
                    <span>● CBC</span><span>● Biochem</span><span>● Thyroid</span><span>● Others</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-xl border border-white/10 bg-[#10223E] p-3">
                <div className="mb-2 flex items-center justify-between"><p className="text-[9px] font-bold text-white">Recent patient reports</p><span className="text-[8px] text-cyan-300">View all →</span></div>
                <div className="space-y-2">
                  {[
                    ["Sample record","CBC · Complete","Ready"],
                    ["Sample record","LFT · Biochemistry","Processing"],
                    ["Sample record","Thyroid profile","Ready"],
                  ].map(([name,test,status],i)=>(
                    <div key={i} className="flex items-center justify-between border-t border-white/5 pt-2">
                      <div className="flex min-w-0 items-center gap-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cyan-400/10 text-cyan-300"><FileText size={11}/></span><div className="min-w-0"><p className="truncate text-[8px] font-bold text-slate-200">{name}</p><p className="text-[7px] text-slate-500">{test}</p></div></div>
                      <span className={`rounded-full px-2 py-1 text-[7px] font-bold ${status==="Ready"?"bg-emerald-400/10 text-emerald-300":"bg-amber-400/10 text-amber-300"}`}>{status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Code-drawn lab technician in a white apron, seated at a workstation */}
        <div className="relative mt-3 flex items-end justify-end overflow-hidden rounded-xl border border-cyan-300/15 bg-[linear-gradient(110deg,#0C2442,#102E50_55%,#07172D)] px-3 pt-3 sm:px-5">
          <div className="absolute left-4 top-4 z-10 max-w-[46%]">
            <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-cyan-300">Built for real lab teams</p>
            <p className="mt-1 text-xs font-extrabold leading-snug text-white sm:text-sm">A smarter workday<br/>for every technician.</p>
            <p className="mt-1.5 text-[8px] leading-relaxed text-slate-400 sm:text-[9px]">Patient records · Results · Reports · Billing</p>
          </div>
          <svg viewBox="0 0 360 170" className="relative z-0 w-[72%] max-w-[360px]" role="img" aria-label="Illustration of a laboratory technician in a white apron working at a computer">
            <defs>
              <linearGradient id="coatFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF"/><stop offset="1" stopColor="#B9D4E8"/></linearGradient>
              <linearGradient id="screenFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1D6BA8"/><stop offset="1" stopColor="#071B35"/></linearGradient>
            </defs>
            <path d="M8 151H350" stroke="#315779" strokeWidth="3" strokeLinecap="round"/>
            {/* desk and monitor */}
            <path d="M185 116H348L335 133H183Z" fill="#193A5A"/>
            <rect x="234" y="36" width="99" height="75" rx="6" fill="#06101F" stroke="#7DD3FC" strokeWidth="2"/>
            <rect x="240" y="42" width="87" height="62" rx="3" fill="url(#screenFill)"/>
            <path d="M247 91L260 80L272 84L286 64L300 71L317 54" fill="none" stroke="#4DEBFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M247 96H319" stroke="#7DD3FC" strokeOpacity=".45"/>
            <path d="M279 111V124M263 126H296" stroke="#A5CBE5" strokeWidth="4" strokeLinecap="round"/>
            <rect x="203" y="132" width="147" height="5" rx="2.5" fill="#456987"/>
            {/* seated technician body */}
            <path d="M84 146C90 119 101 100 127 94L157 95C179 105 193 119 198 146Z" fill="#163B5B"/>
            <path d="M111 99L129 91L151 94L166 112L151 145H102Z" fill="url(#coatFill)" stroke="#D8EAF6" strokeWidth="2"/>
            <path d="M127 95L138 108L149 95M138 108L133 145" stroke="#7B9FB9" strokeWidth="2" fill="none"/>
            <path d="M121 107L111 130M154 108L165 128" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round"/>
            {/* head and hair */}
            <ellipse cx="138" cy="62" rx="23" ry="27" fill="#B97852"/>
            <path d="M116 60C112 35 129 27 148 33C163 38 165 52 158 62L154 49C143 52 132 46 125 43L120 64Z" fill="#17283A"/>
            <path d="M157 65C166 78 163 92 153 97" stroke="#B97852" strokeWidth="7" strokeLinecap="round"/>
            <path d="M137 70L144 72" stroke="#6D3E32" strokeWidth="2" strokeLinecap="round"/>
            {/* arm reaching toward keyboard */}
            <path d="M157 113C180 117 194 124 215 127" stroke="#B97852" strokeWidth="10" strokeLinecap="round"/>
            <path d="M215 127L231 127" stroke="#E9B18A" strokeWidth="8" strokeLinecap="round"/>
            <path d="M192 139H235" stroke="#A8C9E2" strokeWidth="4" strokeLinecap="round"/>
            {/* apron pocket and ID */}
            <rect x="111" y="119" width="17" height="16" rx="2" fill="#E6F3FC" stroke="#8EACC3"/>
            <path d="M117 123H123M117 127H123" stroke="#4F7896" strokeWidth="1.5"/>
            <rect x="148" y="111" width="9" height="13" rx="1.5" fill="#D7F4FF" stroke="#6BA6C7"/>
          </svg>
        </div>
      </div>
      <div className="absolute -bottom-4 -left-2 hidden rounded-xl border border-emerald-300/25 bg-[#071B2E] px-4 py-3 shadow-[0_14px_35px_rgba(0,0,0,.4)] sm:block">
        <div className="flex items-center gap-2 text-xs font-bold text-white"><ShieldCheck size={16} className="text-emerald-300"/> Secure lab workspace</div>
        <p className="mt-1 text-[9px] text-slate-400">Patient-first. Paperless-ready.</p>
      </div>
    </div>
  );
}




function DdlBrandMark({ size = 54 }: { size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-2xl border border-cyan-200/60 bg-[linear-gradient(145deg,#087BFF_0%,#07549C_48%,#06152D_100%)] shadow-[0_0_22px_rgba(0,190,255,0.38),inset_0_1px_10px_rgba(255,255,255,0.18)] transition duration-300 group-hover:shadow-[0_0_30px_rgba(0,220,255,0.62)]"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 64 64" className="h-[88%] w-[88%] drop-shadow-[0_0_8px_rgba(0,220,255,0.55)]" role="img" aria-label="DDL laboratory logo">
        <defs>
          <linearGradient id="ddlGlass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#8BEAFF" />
          </linearGradient>
          <linearGradient id="ddlLiquid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FF6B83" />
            <stop offset="1" stopColor="#D91F50" />
          </linearGradient>
        </defs>
        <path d="M9 10h10M11 10v17L5.5 39.5A4.5 4.5 0 0 0 9.6 46h9.8a4.5 4.5 0 0 0 4.1-6.5L18 27V10" fill="none" stroke="url(#ddlGlass)" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M8.5 36.5h12.2l2.8 5.2a2 2 0 0 1-1.8 2.9H7.5a2 2 0 0 1-1.8-2.9z" fill="url(#ddlLiquid)"/>
        <path d="M9.5 36.5c2.8-1.7 4.3 1.6 6.8 0 1.7-1.1 2.8-.7 4.1.1" fill="none" stroke="#FFD6DE" strokeWidth="1.4" strokeLinecap="round"/>
        <path d="M27 18h28" stroke="#67E8F9" strokeWidth="1.5" strokeLinecap="round" opacity=".75"/>
        <text x="27" y="39" fill="#FFFFFF" fontSize="20" fontWeight="900" letterSpacing="-1.4">DDL</text>
        <path d="M29 45h25" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" opacity=".85"/>
        <circle cx="53" cy="11" r="3.2" fill="#6FFFD0"/>
        <circle cx="53" cy="11" r="5.5" fill="#6FFFD0" opacity=".13"/>
      </svg>
    </span>
  );
}

export default function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  React.useEffect(() => {
    document.title = "DRN DIGITAL LAB | Laboratory Management Software";
  }, []);

  const navItems = [
    ["Home", "#home"],
    ["Features", "#solutions"],
    ["Plans", "#plans"],
    ["Analyzer", "#analyzer"],
    ["Contact", "#contact"],
  ];

  return (
    <main className="min-h-screen bg-[#07152E] text-slate-100 selection:bg-cyan-400/25 selection:text-cyan-100">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-cyan-300/30 bg-[#06152D]/95 shadow-[0_8px_30px_rgba(0,0,0,0.22)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <a href="#home" className="group flex items-center gap-3.5" aria-label="DRN Digital Lab home">
            <DdlBrandMark size={52} />
            <span className="min-w-0">
              <span className="block whitespace-nowrap text-[21px] font-black leading-none tracking-[-0.045em] text-white sm:text-[25px]">
                DRN <span className="bg-gradient-to-r from-[#4DEBFF] via-[#12CFFF] to-[#39A7FF] bg-clip-text text-transparent drop-shadow-[0_0_10px_rgba(0,191,255,0.34)]">DIGITAL LAB</span>
              </span>
              <span className="mt-1.5 block whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.19em] text-cyan-100/85 sm:text-[10px]">
                {CONFIG.tagline}
              </span>
            </span>
          </a>

          <nav className="hidden items-center gap-2.5 xl:gap-3 lg:flex">
            {navItems.map(([label, href], index) => (
              <a
                key={href}
                href={href}
                className={`rounded-lg border px-2.5 py-2 text-xs font-extrabold transition-all duration-200 ${
                  index === 0
                    ? "border-cyan-200/60 bg-gradient-to-r from-[#087BFF] via-[#087BFF] to-[#00BFEA] text-white shadow-[0_0_20px_rgba(0,174,255,0.48)] ring-1 ring-cyan-100/25"
                    : "border-blue-200/45 bg-gradient-to-b from-[#15599A] via-[#10477F] to-[#0A2B55] text-white shadow-[0_3px_14px_rgba(0,130,255,0.30)] hover:border-cyan-200/70 hover:bg-gradient-to-r hover:from-[#087BFF] hover:to-[#00BFEA] hover:text-white hover:shadow-[0_0_24px_rgba(0,174,255,0.58)]"
                }`}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <a
              href="/login"
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-white transition hover:border-cyan-400/50 hover:text-cyan-300"
            >
              Login
            </a>
            <a
              href={whatsappLink("Hello, I would like to request a free demo of DRN Digital Lab Software.")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white transition border border-rose-300/60 bg-gradient-to-r from-[#090608] via-[#450b18] to-[#991b3a] shadow-[0_0_20px_rgba(136,19,55,0.42)] hover:-translate-y-0.5 hover:from-[#16070b] hover:to-[#be123c] hover:shadow-[0_0_28px_rgba(190,18,60,0.58)]"
            >
              <MessageCircle size={17} />
              Request Demo
            </a>
          </div>

          <button
            type="button"
            className="rounded-lg border border-cyan-300/30 p-2 text-slate-200 lg:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-cyan-300/30 bg-[#081B38] px-5 py-4 lg:hidden">
            <nav className="flex flex-col gap-1">
              {navItems.map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-bold text-slate-100 transition hover:bg-gradient-to-r hover:from-[#087BFF] hover:to-[#00BFEA] hover:text-white hover:shadow-[0_0_18px_rgba(0,174,255,0.35)]"
                >
                  {label}
                </a>
              ))}
              <a href="/login" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-white">
                Login
              </a>
              <a
                href={whatsappLink("Hello, I would like to request a free demo of DRN Digital Lab Software.")}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold text-white border border-rose-300/60 bg-gradient-to-r from-[#090608] via-[#450b18] to-[#991b3a] shadow-[0_0_20px_rgba(136,19,55,0.42)] transition hover:-translate-y-0.5 hover:from-[#16070b] hover:to-[#be123c] hover:shadow-[0_0_28px_rgba(190,18,60,0.58)]"
              >
                <MessageCircle size={17} /> Request Demo
              </a>
            </nav>
          </div>
        )}
      </header>

      {/* Hero */}
      <section id="home" className="relative overflow-hidden border-b border-cyan-300/20 bg-[radial-gradient(ellipse_at_82%_22%,rgba(0,217,255,0.27),transparent_38%),radial-gradient(ellipse_at_8%_88%,rgba(8,123,255,0.22),transparent_42%),linear-gradient(135deg,#07152E_0%,#0B2142_58%,#061329_100%)]">
        <div className="absolute -right-32 -top-40 h-[34rem] w-[34rem] rounded-full border border-white/10" />
        <div className="absolute -right-12 -top-20 h-[26rem] w-[26rem] rounded-full border border-white/10" />

        {/* Compact welcome message sits inside the hero column to prevent a blank band */}
        <div className="relative mx-auto grid max-w-7xl items-start gap-5 px-5 pt-5 pb-7 sm:pt-6 sm:pb-9 lg:grid-cols-2 lg:gap-8 lg:px-8 lg:pt-7 lg:pb-10">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-200/35 bg-cyan-300/[0.08] px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-cyan-100 shadow-[0_0_20px_rgba(0,205,255,0.16)] sm:text-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,255,190,0.9)]" />
              Hello, Lab Partners
            </div>
            <h2 className="mb-2 text-2xl font-black leading-tight tracking-[-0.04em] text-white drop-shadow-[0_0_18px_rgba(0,190,255,0.18)] sm:text-3xl lg:text-[2.1rem]">
              WELCOME TO{" "}
              <span className="bg-gradient-to-r from-cyan-200 via-sky-300 to-blue-400 bg-clip-text text-transparent">
                DRN DIGITAL LAB
              </span>
            </h2>
            <p className="mb-6 text-xs font-medium text-slate-200 sm:text-sm">
              Your trusted digital partner for a smarter, smoother laboratory.
            </p>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-200/55 bg-gradient-to-r from-cyan-400/20 via-blue-400/15 to-cyan-300/10 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-cyan-100 shadow-[0_0_22px_rgba(0,200,255,0.18)]">
              <ShieldCheck size={15} />
              Laboratory Management Platform
            </div>
            <h1 className="text-[2.35rem] font-black leading-[1.06] tracking-[-0.045em] text-white sm:text-5xl lg:text-[3.45rem]">
              Your laboratory.
              <span className="mt-2 block text-cyan-300">One powerful command centre.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">
              Manage patient records, billing, laboratory reports and daily operations
              through one organised digital platform designed for diagnostic laboratories.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <a
                href={whatsappLink("Hello, I would like to book a free DRN Digital Lab Software demo.")}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-extrabold text-white transition duration-300 border border-rose-300/60 bg-gradient-to-r from-[#090608] via-[#450b18] to-[#991b3a] shadow-[0_0_20px_rgba(136,19,55,0.42)] hover:-translate-y-0.5 hover:from-[#16070b] hover:to-[#be123c] hover:shadow-[0_0_28px_rgba(190,18,60,0.58)]"
              >
                Book a Free Demo <ArrowRight size={17} />
              </a>
              <a
                href="#solutions"
                className="inline-flex items-center justify-center rounded-xl border border-cyan-200/45 bg-white/[0.04] px-6 py-3.5 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition duration-300 hover:-translate-y-0.5 hover:border-cyan-200/70 hover:bg-cyan-300/10"
              >
                Explore Features
              </a>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-200">
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-300" /> Patient management</span>
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-300" /> Digital reports</span>
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-300" /> Flexible access</span>
            </div>
          </div>

          <div className="w-full lg:pt-1">
            <LabCommandCenter />
          </div>
        </div>
      </section>

      {/* Intro strip */}
      <section className="border-b border-cyan-300/30 bg-[#06152D]">
        <div className="mx-auto grid max-w-7xl gap-5 px-5 py-5 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
          {[
            { icon: Monitor, title: "Multi-device access", text: "Work across supported computers and mobile devices." },
            { icon: FileDown, title: "Digital documentation", text: "Download bills, labels and laboratory reports." },
            { icon: MessageCircle, title: "Patient communication", text: "Share completed reports through WhatsApp." },
            { icon: LockKeyhole, title: "Controlled access", text: "Manage staff roles and active device sessions." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-300/12 text-cyan-300">
                <Icon size={20} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-white">{title}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-300">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Solutions */}
      <section id="solutions" className="relative overflow-hidden bg-[radial-gradient(ellipse_at_12%_15%,rgba(0,191,255,0.18),transparent_34%),radial-gradient(ellipse_at_90%_85%,rgba(8,123,255,0.20),transparent_38%),linear-gradient(135deg,#061329,#0B2D58_55%,#06152D)] px-5 py-12 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Platform capabilities"
            title="Everything your lab needs, in one place"
            description="A connected set of tools to help diagnostic laboratories organise patient administration, test workflows, billing and report delivery."
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map(({ icon: Icon, title, description, featured }, index) => (
              <article
                key={title}
                className={`rounded-2xl border border-cyan-200/40 bg-gradient-to-br from-[#123E72] via-[#0D2E59] to-[#081D3D] p-6 shadow-[0_12px_32px_rgba(0,100,220,0.22)] transition duration-300 hover:-translate-y-1 hover:border-cyan-200/70 hover:shadow-[0_0_28px_rgba(0,190,255,0.26)] ${featured ? "ring-1 ring-cyan-300/20" : ""}`}
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-300/20 bg-[#102B50]">
                  <Icon
                    size={23}
                    className={[
                      "text-cyan-300",
                      "text-amber-300",
                      "text-rose-300",
                      "text-emerald-300",
                      "text-lime-300",
                      "text-sky-300",
                      "text-violet-300",
                      "text-cyan-200",
                      "text-blue-300",
                    ][index]}
                  />
                </span>
                <h3 className="mt-5 text-lg font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-200">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Analyzer */}
      <section id="analyzer" className="relative overflow-hidden bg-[radial-gradient(ellipse_at_80%_20%,rgba(0,217,255,0.17),transparent_38%),linear-gradient(135deg,#09234A,#0B2D59_55%,#071A38)] px-5 py-12 text-white sm:py-14 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">Optional module</p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Connect your laboratory instruments</h2>
            <p className="mt-5 max-w-xl text-base leading-8 text-slate-300">
              The optional Analyzer Interface can help transfer supported instrument results into the laboratory workflow, reducing repetitive manual entry.
            </p>
            <div className="mt-7 space-y-4">
              {[
                "Uni-directional or bi-directional integration, subject to instrument support",
                "Hematology, biochemistry and immunoassay workflow support",
                "Connectivity options may include HL7, ASTM, TCP/IP and RS232",
              ].map((item) => (
                <div key={item} className="flex items-start gap-3 text-sm leading-6 text-slate-200">
                  <CheckCircle2 className="mt-0.5 shrink-0 text-cyan-300" size={18} />
                  {item}
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-[#0D2850] p-7">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#087BFF] text-white">
              <Cpu size={28} />
            </div>
            <h3 className="mt-6 text-2xl font-bold">Analyzer Interface</h3>
            <p className="mt-2 text-sm text-slate-300">Optional add-on module</p>
            <p className="mt-6 text-4xl font-bold text-cyan-300">₹1,999</p>
            <p className="mt-1 text-xs text-slate-300">As listed for the optional add-on; confirm compatibility and final terms before purchase.</p>
            <a
              href={whatsappLink("Hello, I would like details about the DRN Digital Lab Analyzer Interface add-on and instrument compatibility.")}
              target="_blank"
              rel="noreferrer"
              className="mt-7 w-full inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold text-white transition border border-rose-300/60 bg-gradient-to-r from-[#090608] via-[#450b18] to-[#991b3a] shadow-[0_0_20px_rgba(136,19,55,0.42)] hover:-translate-y-0.5 hover:from-[#16070b] hover:to-[#be123c] hover:shadow-[0_0_28px_rgba(190,18,60,0.58)]"
            >
              Ask About Analyzer Integration <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </section>

      {/* Plans */}
      <section id="plans" className="relative overflow-hidden bg-[radial-gradient(ellipse_at_12%_15%,rgba(0,191,255,0.10),transparent_34%),radial-gradient(ellipse_at_90%_85%,rgba(8,123,255,0.10),transparent_38%),linear-gradient(135deg,#050D19,#09182A_55%,#050D19)] px-5 py-12 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            eyebrow="Flexible plans"
            title="Choose the setup that fits your laboratory"
            description="Start with essential laboratory operations or choose advanced capabilities for a growing diagnostic centre. Contact us for plan pricing and setup details."
          />
          <div className="grid gap-6 lg:grid-cols-2">
            <article className="rounded-2xl border border-slate-400/35 bg-[linear-gradient(145deg,#142B49_0%,#0D203A_58%,#09182D_100%)] p-6 shadow-[0_22px_55px_rgba(0,0,0,0.38)] transition duration-300 hover:-translate-y-1 hover:border-cyan-300/55 hover:shadow-[0_25px_60px_rgba(0,140,255,0.16)] sm:p-7">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#102B50] text-cyan-300">
                  <Stethoscope size={22} />
                </span>
                <div>
                  <h3 className="text-2xl font-bold text-white">Simple Lab</h3>
                  <p className="text-sm text-slate-300">For standalone and smaller laboratories</p>
                </div>
              </div>
              <div className="mt-5 rounded-xl border border-slate-500/55 bg-[#07182D] px-4 py-3 text-sm font-bold text-white">
                1 PC + 1 mobile device access
              </div>
              <ul className="mt-5 space-y-2.5">
                {simpleFeatures.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm leading-6 text-slate-200">
                    <Check className="mt-0.5 shrink-0 text-cyan-300" size={17} />
                    {feature}
                  </li>
                ))}
              </ul>
              <a
                href={whatsappLink("Hello, please share the pricing and details for the DRN Digital Lab Simple Lab plan.")}
                target="_blank"
                rel="noreferrer"
                className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold text-white transition border border-rose-300/60 bg-gradient-to-r from-[#090608] via-[#450b18] to-[#991b3a] shadow-[0_0_20px_rgba(136,19,55,0.42)] hover:-translate-y-0.5 hover:from-[#16070b] hover:to-[#be123c] hover:shadow-[0_0_28px_rgba(190,18,60,0.58)]"
              >
                Request Simple Lab Quote <ArrowRight size={17} />
              </a>
            </article>

            <article className="relative rounded-2xl border border-cyan-300/65 bg-[linear-gradient(145deg,#12365B_0%,#0B2442_55%,#07172C_100%)] p-6 shadow-[0_24px_65px_rgba(0,0,0,0.48),0_0_32px_rgba(0,180,255,0.12)] transition duration-300 hover:-translate-y-1 hover:border-cyan-200/80 hover:shadow-[0_28px_70px_rgba(0,150,255,0.20)] sm:p-7">
              <span className="absolute right-7 top-7 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1 text-[9px] font-extrabold uppercase tracking-[0.16em] text-cyan-200">Advanced plan</span>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#102B50] text-cyan-300">
                  <Building2 size={22} />
                </span>
                <div>
                  <h3 className="text-2xl font-bold text-white">Pro Lab</h3>
                  <p className="text-sm text-slate-300">For growing labs and B2B networks</p>
                </div>
              </div>
              <div className="mt-5 rounded-xl border border-cyan-300/35 bg-[#07182D] px-4 py-3 text-sm font-bold text-cyan-100">
                3 PCs + 2 mobile devices access
              </div>
              <ul className="mt-5 space-y-2.5">
                {proFeatures.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm leading-6 text-slate-200">
                    <Check className="mt-0.5 shrink-0 text-cyan-300" size={17} />
                    {feature}
                  </li>
                ))}
              </ul>
              <a
                href={whatsappLink("Hello, I would like a quote and demo for the DRN Digital Lab Pro Lab plan.")}
                target="_blank"
                rel="noreferrer"
                className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold text-white transition border border-rose-300/60 bg-gradient-to-r from-[#090608] via-[#450b18] to-[#991b3a] shadow-[0_0_20px_rgba(136,19,55,0.42)] hover:-translate-y-0.5 hover:from-[#16070b] hover:to-[#be123c] hover:shadow-[0_0_28px_rgba(190,18,60,0.58)]"
              >
                Request Pro Lab Quote <ArrowRight size={17} />
              </a>
            </article>
          </div>
        </div>
      </section>

      {/* Contact: security, support, CTA and footer are grouped into one scroll destination */}
      <section id="contact" className="bg-[#0B2142]">
        <div className="mx-auto grid max-w-7xl gap-6 px-5 py-9 md:grid-cols-3 lg:px-8">
          {[
            { icon: ShieldCheck, title: "Security-conscious access", text: "Role-based staff access and device-session controls help manage who can use the system." },
            { icon: Cloud, title: "Designed for growth", text: "Cloud and multi-branch capabilities support laboratories as their operations expand." },
            { icon: Headphones, title: "Setup & support", text: "Get in touch for onboarding, plan selection and technical assistance." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-cyan-300/40 bg-gradient-to-br from-[#10396B] to-[#081D3D] p-6 shadow-[0_8px_25px_rgba(0,100,220,0.16)]">
              <Icon className="text-cyan-300" size={25} />
              <h3 className="mt-4 font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">{text}</p>
            </div>
          ))}
        </div>

      {/* CTA */}
      <div className="bg-[#081A35] px-5 pb-9 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 rounded-2xl border border-cyan-300/35 bg-[linear-gradient(115deg,#0B2142,#0D2A52_60%,#07152E)] px-7 py-10 text-white shadow-[0_18px_55px_rgba(0,0,0,0.25)] sm:px-10 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-100">Take the next step</p>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">Bring your laboratory workflow together.</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-cyan-50">
              Contact DRN DIGITAL LAB to discuss your laboratory requirements and arrange a product demonstration.
            </p>
          </div>
          <a
            href={whatsappLink("Hello, I would like to discuss DRN Digital Lab Software and arrange a product demonstration.")}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-extrabold text-white transition duration-300 border border-emerald-300/60 bg-gradient-to-r from-[#052e16] via-[#047857] to-[#16a34a] shadow-[0_8px_24px_rgba(16,185,129,0.38)] hover:-translate-y-0.5 hover:from-[#064e3b] hover:to-[#22c55e] hover:shadow-[0_12px_32px_rgba(16,185,129,0.52)]"
          >
            <MessageCircle size={18} /> Contact on WhatsApp
          </a>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-[#030B19] px-5 py-8 text-slate-300 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3">
              <DdlBrandMark size={44} />
              <div>
                <p className="font-extrabold text-white">DRN DIGITAL LAB</p>
                <p className="text-xs text-slate-300">{CONFIG.tagline}</p>
              </div>
            </div>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">
              Digital tools for patient administration, laboratory workflows, billing and report delivery.
            </p>
          </div>

          <div>
            <h3 className="font-bold text-white">Quick Links</h3>
            <div className="mt-4 flex flex-col gap-3 text-sm">
              <a href="#home" className="hover:text-cyan-300">Home</a>
              <a href="#solutions" className="hover:text-cyan-300">Features</a>
              <a href="#plans" className="hover:text-cyan-300">Plans</a>
              <a href="#analyzer" className="hover:text-cyan-300">Analyzer Interface</a>
              <a href="#contact" className="hover:text-cyan-300">Contact</a>
              <a href="/login" className="hover:text-cyan-300">Login</a>
            </div>
          </div>

          <div>
            <h3 className="font-bold text-white">Contact</h3>
            <div className="mt-4 space-y-3 text-sm text-slate-300">
              <a href={`tel:${CONFIG.phone.replace(/\s/g, "")}`} className="flex items-start gap-2 hover:text-cyan-300">
                <MessageCircle size={16} className="mt-0.5 shrink-0" /> {CONFIG.phone}
              </a>
              <a href={`mailto:${CONFIG.email}`} className="flex items-start gap-2 break-all hover:text-cyan-300">
                <Mail size={16} className="mt-0.5 shrink-0" /> {CONFIG.email}
              </a>
              <p className="flex items-start gap-2">
                <MapPin size={16} className="mt-0.5 shrink-0" /> {CONFIG.address}
              </p>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-cyan-300/30 pt-6 text-xs text-slate-300">
          © 2026 DRN DIGITAL LAB. All rights reserved.
        </div>
      </footer>
      </section>
    </main>
  );
}
