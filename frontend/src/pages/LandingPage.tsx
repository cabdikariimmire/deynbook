import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Archive,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Globe,
  MessageSquare,
  Moon,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import { DeynBookLogo } from '@/components/shared/DeynBookLogo';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/useTheme';

const COPY = {
  so: {
    navFeatures: 'Adeegyada',
    navHow: 'Sida uu u shaqeeyo',
    navPricing: 'Qiimaha',
    navFaq: "Su'aalaha",
    login: 'Gal Akoonka',
    startFree: 'Bilaash ku Bilow',
    badge: 'Nidaamka #1 ee Maamulka Deymaha Tukaamada Soomaaliya',
    heroTitle1: 'Deymaha Tukaankaaga Hal Meel Ku Maamul —',
    heroTitle2: "Buug La'aan, Khalad La'aan.",
    heroDesc:
      'DeynBook wuxuu tukaamada, bakhaarrada, iyo ganacsiyada yaryar ka caawiyaa diiwaangelinta deymaha alaab-alaabta ah, dhigashada macaamiisha (jawaan/kartoon), lacag-bixinta, kharashyada, iyo xasuusinta WhatsApp — toos mobile-kaaga.',
    ctaPrimary: 'Tijaabi 1 Bil Bilaash ah',
    ctaSecondary: 'Gal Akoonkaaga',
    trust1: 'Xisaab 100% Sax ah',
    trust2: 'Mobile App (PWA) & Computer',
    trust3: 'Af-Soomaali & English',
    trust4: 'Xasuusin WhatsApp 1 Gujin',
    featuresBadge: 'ADEEGYADA MUHIIMKA AH',
    featuresTitle: 'Wax kasta oo tukaankaagu u baahan yahay hal meel',
    featuresSub:
      'Waxaa loo dhisay si gaar ah hab-ganacsiga tukaamada Soomaaliyeed — fudud, degdeg ah, xogtaaduna waa ammaan.',
    features: [
      {
        icon: BookOpen,
        title: 'Deymo Alaab-Alaab ah & Rasiid Nadiif ah',
        desc: 'Qor alaab kasta tiradeeda iyo qiimaheeda (tusaale 20kg Sokor, 3L Saliid) — nidaamku wuxuu si toos ah isugu darayaa wadarta iyo haraaga macmiilka.',
      },
      {
        icon: Archive,
        title: 'Dhigasho (Alaabta Macmiilka)',
        desc: 'Haddii macmiilku iibsado 1 Jawaan Bariis (50kg) ama 1 Kartoon Baasto (20 Bac) oo uu dukaanka dhigto, maalin kasta inta uu qaato ka jar ilaa ay dhammaato.',
      },
      {
        icon: CreditCard,
        title: 'Lacag-bixinta & Rasiid PDF',
        desc: 'Diiwaangeli bixinta EVC Plus, Zaad, Sahal, Caddaan, ama Bangi. Haraagu isla markiiba wuu yaraadaa, rasiid PDF ahna hal gujin ayaad u diri kartaa.',
      },
      {
        icon: Receipt,
        title: 'Kharashyada & Saafi (Net Cash)',
        desc: 'La soco kirada, korontada, mushaharka, iyo xammaalka tukaanka. Warbixinuhu waxay kuu xisaabinayaan lacagta soo gashay iyo tan ka baxday.',
      },
      {
        icon: MessageSquare,
        title: 'Xasuusin WhatsApp oo Af-Soomaali ah',
        desc: 'Hal gujin ugu dir macmiilka fariin xushmad leh oo Af-Soomaali ah oo sheegaysa haraaga ku harsan, bil walbana si nadiif ah u kala saar.',
      },
      {
        icon: ShieldCheck,
        title: 'Shaqaalaha & Amniga Xogta',
        desc: 'Sii shaqaalaha akoon ay deyn iyo kharash ku qoraan iyagoon tirtiri karin xogta. Xogtaadu waxay ku kaydsan tahay cloud ammaan ah — marnaba ma lumayso.',
      },
    ],
    howBadge: 'SIDA UU U SHAQEEYO',
    howTitle: 'Ku bilow wax ka yar 2 daqiiqo',
    steps: [
      {
        num: '01',
        title: 'Is-diiwaangeli WhatsApp',
        desc: 'Geli magaca tukaankaaga iyo lambarkaaga WhatsApp — waxaad helaysaa kood xaqiijin ah (OTP) isla ilbiriqsigaas.',
      },
      {
        num: '02',
        title: 'Qor Deymaha & Dhigashada',
        desc: 'Qor magaca macmiilka iyo alaabaha uu qaatay — haddii macmiilku ama alaabtu cusub tahay si toos ah ayay u diiwaangashanaysaa.',
      },
      {
        num: '03',
        title: 'La soco Haraaga & Warbixinta',
        desc: 'Arag wadarta deynta maqan, lacagta la helay, kharashyada, iyo bayaanka PDF ama Excel wakhti kasta.',
      },
    ],
    pricingBadge: 'QIIMAHA RUKUNKA',
    pricingTitle: 'Qiimo fudud oo tukaan kasta awoodo',
    pricingSub: 'Ku bilow 1 bil oo tijaabo bilaash ah. Ma jiro kharash qarsoon.',
    plans: [
      {
        name: 'Tijaabo Bilaash ah',
        price: '$0',
        period: '/ 30 maalmood',
        desc: 'Tijaabi dhammaan adeegyada DeynBook tukaankaaga gudihiisa bil dhan bilaash.',
        cta: 'Bilow Tijaabada Bilaashka ah',
        highlighted: false,
        perks: [
          'Macaamiil iyo deymo aan xad lahayn',
          'Diiwaangelinta alaabaha & halbeegyada',
          'Lacag-bixinta & rasiid PDF',
          'Xasuusinta WhatsApp (Af-Soomaali)',
        ],
      },
      {
        name: 'PRO — Bille',
        price: '$5',
        period: '/ bishii',
        desc: 'Ku habboon tukaamada yaryar iyo kuwa dhexdhexaadka ah ee maalinlaha u shaqeeya.',
        cta: 'Dooro PRO Bille',
        highlighted: true,
        badge: 'Ugu Caansan',
        perks: [
          'Wax kasta oo ku jira Tijaabada',
          'Qaybta Kharashyada & Saafi (Net Cash)',
          'Warbixino PDF & Excel oo dhammaystiran',
          'Akoonno shaqaale (Manager & Employee)',
          'Taageero toos ah oo WhatsApp ah',
        ],
      },
      {
        name: 'ENTERPRISE — Sanadle',
        price: '$50',
        period: '/ sanadkii',
        desc: 'Keydi 2 bilood oo bilaash ah! Ku habboon bakhaarrada iyo tukaamada waaweyn.',
        cta: 'Dooro Sanadle',
        highlighted: false,
        perks: [
          'Wax kasta oo ku jira PRO',
          'Qaybta Dhigashada (Jawaan / Kartoon)',
          'Shaqaale aan xad lahayn & Audit Logs',
          'Backup joogto ah & mudnaan sare',
          '2 bilood oo bilaash ah (Qiimo dhimis)',
        ],
      },
    ],
    faqBadge: "SU'AALAHA BADAN",
    faqTitle: "Su'aalaha ay tukaanleydu na weydiiyaan",
    faqs: [
      {
        q: 'Haddii mobile-ku iga lumo ama jabo, xogta deymuhu ma lumaysaa?',
        a: 'Maya! Dhammaan xogta tukaankaagu waxay si toos ah ugu kaydsan tahay server-ka cloud-ka ah. Mobile kale ama computer ayaad lambarkaaga iyo password-kaaga kaga geli kartaa isla markiiba.',
      },
      {
        q: 'Ma u baahanahay computer si aan DeynBook u isticmaalo?',
        a: 'Maya, mobile-kaaga caadiga ah ayaad si buuxda ugu isticmaali kartaa (Android & iPhone), waxaana u degsan kartaa sida App caadi ah (PWA). Computer-kana si qurux badan ayuu ugu shaqeeyaa.',
      },
      {
        q: 'Shaqaalahaygu ma tirtiri karaan deymaha ama kharashyada?',
        a: 'Maya. Shaqaalaha (Employee) wuxuu diiwaangelin karaa macaamiil, deymo, lacag-bixin, iyo kharashyo, laakiin mulkiilaha (Owner) oo keliya ayaa wax tirtiri kara ama ka noqon kara.',
      },
      {
        q: 'Sideen u bixiyaa lacagta rukunka marka tijaabadu dhammaato?',
        a: 'Waxaad si fudud ugu bixin kartaa EVC Plus, Zaad, ama Sahal, kaddibna maamulka DeynBook ayaa isla ilbiriqsigaas kuu cusboonaysiinaya rukunkaaga (Bille ama Sanadle).',
      },
    ],
    finalTitle: 'Diyaar ma u tahay inaad ka gudubto buugga gacanta?',
    finalSub:
      'Ku biir tukaamada casriga ah ee DeynBook ku ilaaliya xisaabtooda maalin kasta. Sameyso akoonkaaga hadda — 1 bil waa bilaash.',
    footerRights: 'Dhammaan xuquuqdu way dhowran tahay.',
  },
  en: {
    navFeatures: 'Features',
    navHow: 'How It Works',
    navPricing: 'Pricing',
    navFaq: 'FAQ',
    login: 'Sign In',
    startFree: 'Start Free',
    badge: '#1 Debt & Credit Ledger for Modern Shops',
    heroTitle1: 'Manage Your Shop Debts in One Place —',
    heroTitle2: 'No Paper Books, Zero Errors.',
    heroDesc:
      'DeynBook helps shops and wholesalers track itemized customer debts, prepaid stored goods (sacks & cartons), payments, daily expenses, and WhatsApp reminders — right from your phone.',
    ctaPrimary: 'Start 1-Month Free Trial',
    ctaSecondary: 'Sign In to Account',
    trust1: '100% Exact Integer Math',
    trust2: 'Mobile PWA & Desktop',
    trust3: 'Somali & English UI',
    trust4: '1-Click WhatsApp Reminders',
    featuresBadge: 'CORE CAPABILITIES',
    featuresTitle: 'Everything your shop needs in one clean app',
    featuresSub:
      'Purpose-built for real daily shop workflows — fast on mobile, accurate to the cent, and securely backed up.',
    features: [
      {
        icon: BookOpen,
        title: 'Itemized Multi-Product Debts',
        desc: 'Record exact items, quantities, and prices (e.g. 20kg Sugar, 3L Oil) with automatic total calculation and clean receipt-style customer ledgers.',
      },
      {
        icon: Archive,
        title: 'Stored Goods (Dhigasho)',
        desc: 'Track prepaid items customers leave at your shop (like a 50kg Rice sack or 20-pack Pasta carton) and deduct daily pickups until completed.',
      },
      {
        icon: CreditCard,
        title: 'Payments & Instant PDF Receipts',
        desc: 'Accept EVC Plus, Zaad, Sahal, Cash, or Bank Transfer with automatic FIFO allocation and downloadable PDF receipts.',
      },
      {
        icon: Receipt,
        title: 'Shop Expenses & Net Cash',
        desc: 'Log rent, utilities, salaries, and transport costs. Staff can record expenses while owners monitor true net cash flow.',
      },
      {
        icon: MessageSquare,
        title: 'Somali & English WhatsApp Reminders',
        desc: 'Send polite balance reminders via WhatsApp in one tap, with monthly-grouped ledgers that keep current-month debts cleanly on top.',
      },
      {
        icon: ShieldCheck,
        title: 'Role Permissions & Cloud Safety',
        desc: 'Owner, Manager, and Employee roles protect your financial history from unauthorized edits or deletions, backed up securely in the cloud.',
      },
    ],
    howBadge: 'HOW IT WORKS',
    howTitle: 'Get started in under 2 minutes',
    steps: [
      {
        num: '01',
        title: 'Register with WhatsApp',
        desc: 'Enter your shop name and WhatsApp number — verify instantly with a 6-digit WhatsApp OTP code.',
      },
      {
        num: '02',
        title: 'Record Debts & Stored Goods',
        desc: 'Search or auto-create customers and products in one flow — no complicated setup required.',
      },
      {
        num: '03',
        title: 'Track Balances & Reports',
        desc: 'Monitor outstanding balances, collections, expenses, and export PDF or Excel reports anytime.',
      },
    ],
    pricingBadge: 'SIMPLE PRICING',
    pricingTitle: 'Affordable plans built for every shop',
    pricingSub: 'Start with a full 1-month free trial. No hidden fees.',
    plans: [
      {
        name: '1-Month Free Trial',
        price: '$0',
        period: '/ 30 days',
        desc: 'Test every feature inside your real shop for a full month at zero cost.',
        cta: 'Start Free Trial',
        highlighted: false,
        perks: [
          'Unlimited customers & debts',
          'Product catalog & custom units',
          'Payments & PDF receipts',
          'WhatsApp reminders (SO & EN)',
        ],
      },
      {
        name: 'PRO — Monthly',
        price: '$5',
        period: '/ month',
        desc: 'Ideal for active retail shops and small businesses managing daily credit.',
        cta: 'Choose Monthly PRO',
        highlighted: true,
        badge: 'Most Popular',
        perks: [
          'Everything in Free Trial',
          'Expenses tracking & Net Cash reports',
          'Full PDF & Excel financial exports',
          'Staff accounts (Manager & Employee)',
          'Direct WhatsApp support',
        ],
      },
      {
        name: 'ENTERPRISE — Yearly',
        price: '$50',
        period: '/ year',
        desc: 'Save 2 months free! Built for wholesalers and high-volume markets.',
        cta: 'Choose Yearly Plan',
        highlighted: false,
        perks: [
          'Everything in PRO',
          'Stored Goods (Dhigasho) module',
          'Unlimited staff & full audit logs',
          'Priority backups & support',
          '2 months free included',
        ],
      },
    ],
    faqBadge: 'FAQ',
    faqTitle: 'Frequently asked questions',
    faqs: [
      {
        q: 'If I lose my phone, do I lose my customer debt records?',
        a: 'No! All records are stored safely on our cloud server. Simply log in from any new phone or computer and everything is immediately there.',
      },
      {
        q: 'Do I need a laptop or computer to use DeynBook?',
        a: 'Not at all. DeynBook is designed mobile-first and installable as a PWA app on Android and iPhone, while also working great on desktop.',
      },
      {
        q: 'Can employees delete debts or manipulate records?',
        a: 'No. Employees can record customers, debts, payments, and expenses, while only the Owner can reverse transactions or edit sensitive records.',
      },
      {
        q: 'How do I pay for my monthly or yearly subscription?',
        a: 'Pay easily via EVC Plus, Zaad, or Sahal and your shop plan is renewed immediately.',
      },
    ],
    finalTitle: 'Ready to replace paper debt notebooks forever?',
    finalSub:
      'Join modern shops using DeynBook every day to protect their balances and collect faster. Start your free 1-month trial today.',
    footerRights: 'All rights reserved.',
  },
};

export function LandingPage() {
  const { i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isSo = i18n.language !== 'en';
  const c = isSo ? COPY.so : COPY.en;
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleLanguage = () => {
    const next = isSo ? 'en' : 'so';
    i18n.changeLanguage(next);
    window.localStorage.setItem('deynbook_lang', next);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-foreground selection:bg-emerald-500/20">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/welcome" className="shrink-0">
            <DeynBookLogo darkText />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              {c.navFeatures}
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              {c.navHow}
            </a>
            <a href="#pricing" className="hover:text-foreground transition-colors">
              {c.navPricing}
            </a>
            <a href="#faq" className="hover:text-foreground transition-colors">
              {c.navFaq}
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"
              aria-label="Switch language"
            >
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              {isSo ? 'SO' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Toggle dark mode"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/login">{c.login}</Link>
            </Button>
            <Button size="sm" asChild className="rounded-full px-4">
              <Link to="/register">{c.startFree}</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 dark:border-emerald-900 bg-emerald-50/90 dark:bg-emerald-950/50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>{c.badge}</span>
            </div>

            <h1 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
              {c.heroTitle1}{' '}
              <span className="text-primary">{c.heroTitle2}</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
              {c.heroDesc}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
              <Button size="lg" asChild className="w-full sm:w-auto rounded-full px-7 h-12 text-sm font-semibold shadow-lg shadow-primary/25">
                <Link to="/register">
                  {c.ctaPrimary}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="w-full sm:w-auto rounded-full px-7 h-12 text-sm font-semibold bg-card">
                <Link to="/login">{c.ctaSecondary}</Link>
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-3 text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto lg:mx-0">
              {[c.trust1, c.trust2, c.trust3, c.trust4].map((item) => (
                <div key={item} className="flex items-center gap-1.5 justify-center lg:justify-start">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Live App Preview Mockup */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="relative w-full max-w-[380px] rounded-[32px] border-[6px] border-slate-900 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 shadow-[0_30px_80px_-20px_rgba(5,150,105,0.28)] overflow-hidden">
              {/* Mockup Top Bar */}
              <div className="flex items-center justify-between bg-white dark:bg-slate-900 border-b border-border px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-lg bg-primary flex items-center justify-center text-white font-bold text-xs">
                    D
                  </div>
                  <span className="font-heading text-sm font-bold">Barwaaqo Market</span>
                </div>
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                  LIVE PWA
                </span>
              </div>

              {/* Mockup Body */}
              <div className="p-4 space-y-3">
                {/* 3 KPI Cards */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-white dark:bg-slate-800 border border-border border-t-[3px] border-t-amber-500 p-2.5">
                    <p className="text-[10px] text-muted-foreground font-medium">
                      {isSo ? 'Haraaga' : 'Balance'}
                    </p>
                    <p className="font-heading text-sm font-bold tabular-nums mt-0.5">$430.05</p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-slate-800 border border-border border-t-[3px] border-t-primary p-2.5">
                    <p className="text-[10px] text-muted-foreground font-medium">
                      {isSo ? 'Bixiyay' : 'Paid'}
                    </p>
                    <p className="font-heading text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                      $215.50
                    </p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-slate-800 border border-border border-t-[3px] border-t-blue-500 p-2.5">
                    <p className="text-[10px] text-muted-foreground font-medium">
                      {isSo ? 'Macaamiil' : 'Customers'}
                    </p>
                    <p className="font-heading text-sm font-bold tabular-nums mt-0.5">28</p>
                  </div>
                </div>

                {/* Itemized Receipt Preview */}
                <div className="rounded-2xl bg-white dark:bg-slate-800 border border-border p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-foreground">Maxamed Cali</p>
                      <p className="text-[10px] text-muted-foreground">DBT-000042 • Today</p>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-amber-600">+$31.50</span>
                  </div>
                  <div className="rounded-xl bg-secondary/50 divide-y divide-border/60 text-[11px]">
                    <div className="flex justify-between px-2.5 py-1.5">
                      <span>20kg Sokor cadaan</span>
                      <span className="font-semibold tabular-nums">$20.00</span>
                    </div>
                    <div className="flex justify-between px-2.5 py-1.5">
                      <span>3L Saliid caddeey</span>
                      <span className="font-semibold tabular-nums">$5.50</span>
                    </div>
                    <div className="flex justify-between px-2.5 py-1.5">
                      <span>10kg Bariis burbur</span>
                      <span className="font-semibold tabular-nums">$6.00</span>
                    </div>
                  </div>
                </div>

                {/* Dhigasho Preview */}
                <div className="rounded-2xl bg-white dark:bg-slate-800 border border-border p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold flex items-center gap-1.5">
                      <Archive className="h-3.5 w-3.5 text-primary" />
                      {isSo ? 'Dhigasho: Bariis (1 Jawaan)' : 'Stored: Rice (1 Sack)'}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-600 tabular-nums">
                      35 / 50 kg
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                    <div className="h-full w-[70%] rounded-full bg-primary" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 sm:py-24 bg-white dark:bg-slate-900/50 border-y border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              {c.featuresBadge}
            </span>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-foreground">
              {c.featuresTitle}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">{c.featuresSub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {c.features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-border bg-card p-6 space-y-3 hover:border-primary/40 hover:shadow-elevated transition-all"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-base font-bold text-foreground">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-xl mx-auto space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              {c.howBadge}
            </span>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-foreground">
              {c.howTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {c.steps.map((s) => (
              <div
                key={s.num}
                className="relative rounded-2xl border border-border bg-card p-6 space-y-3"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 font-heading text-sm font-extrabold text-primary">
                  {s.num}
                </span>
                <h3 className="font-heading text-lg font-bold text-foreground">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-16 sm:py-24 bg-white dark:bg-slate-900/50 border-y border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              {c.pricingBadge}
            </span>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-foreground">
              {c.pricingTitle}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">{c.pricingSub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {c.plans.map((p) => (
              <div
                key={p.name}
                className={`relative rounded-2xl p-6 flex flex-col justify-between border transition-all ${
                  p.highlighted
                    ? 'border-primary bg-card shadow-[0_20px_50px_-15px_rgba(5,150,105,0.25)] ring-2 ring-primary/20'
                    : 'border-border bg-card'
                }`}
              >
                {p.badge && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-[11px] font-bold text-white shadow-sm">
                    {p.badge}
                  </span>
                )}

                <div className="space-y-4">
                  <div>
                    <h3 className="font-heading text-lg font-bold text-foreground">{p.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{p.desc}</p>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-heading text-4xl font-extrabold tabular-nums text-foreground">
                      {p.price}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground">{p.period}</span>
                  </div>
                  <ul className="space-y-2.5 pt-2 border-t border-border">
                    {p.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2 text-xs sm:text-sm text-foreground">
                        <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  asChild
                  variant={p.highlighted ? 'default' : 'outline'}
                  className="w-full rounded-full mt-6 h-11 font-semibold"
                >
                  <Link to="/register">{p.cta}</Link>
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              {c.faqBadge}
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground">
              {c.faqTitle}
            </h2>
          </div>

          <div className="space-y-3">
            {c.faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-border bg-card overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-heading text-sm sm:text-base font-bold text-foreground hover:bg-accent/40 transition-colors"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border/50 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="pb-16 sm:pb-24 px-4 sm:px-6">
        <div className="mx-auto max-w-5xl rounded-3xl bg-gradient-to-br from-[#042F2E] via-[#064E3B] to-[#059669] p-8 sm:p-14 text-center text-white shadow-2xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-200">
            <Smartphone className="h-3.5 w-3.5" />
            <span>DeynBook PWA • Android, iOS &amp; Web</span>
          </div>
          <h2 className="font-heading text-2xl sm:text-4xl font-extrabold max-w-2xl mx-auto leading-tight">
            {c.finalTitle}
          </h2>
          <p className="text-sm sm:text-base text-emerald-100/90 max-w-xl mx-auto">
            {c.finalSub}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              size="lg"
              asChild
              className="w-full sm:w-auto rounded-full bg-white text-[#064E3B] hover:bg-emerald-50 font-bold px-8 h-12"
            >
              <Link to="/register">
                {c.ctaPrimary}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="w-full sm:w-auto rounded-full border-white/30 bg-white/10 text-white hover:bg-white/20 px-8 h-12"
            >
              <Link to="/login">{c.ctaSecondary}</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-white dark:bg-slate-950 py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <DeynBookLogo darkText />
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-foreground">
              {c.login}
            </Link>
            <Link to="/register" className="hover:text-foreground">
              {c.startFree}
            </Link>
            <a href="#pricing" className="hover:text-foreground">
              {c.navPricing}
            </a>
          </div>
          <p>
            © {new Date().getFullYear()} DeynBook. {c.footerRights}
          </p>
        </div>
      </footer>
    </div>
  );
}
