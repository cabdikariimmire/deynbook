import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Archive,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Flame,
  Globe,
  MessageSquare,
  Moon,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { DeynBookLogo } from '@/components/shared/DeynBookLogo';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/useTheme';
import { useGetSiteContentQuery } from '@/services/api';

const COPY = {
  so: {
    navFeatures: 'Adeegyada',
    navCompare: 'Isbarbardhig',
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
    featuresTitle: 'Wax kasta oo tukaankaagu u baahan yahay — qaab casri ah',
    featuresSub:
      'Waxaa loo dhisay si gaar ah hab-ganacsiga tukaamada Soomaaliyeed — fudud, degdeg ah, xogtaaduna waa ammaan.',
    bento1Title: 'Deymo Alaab-Alaab ah & Rasiid Nadiif ah',
    bento1Desc:
      'Qor alaab kasta tiradeeda iyo qiimaheeda (tusaale 20kg Sokor, 3L Saliid) — nidaamku si toos ah ayuu isugu darayaa wadarta, alaabta cusubna wuu isku diiwaangelinayaa.',
    bento2Title: 'Dhigasho (Alaabta Macmiilka)',
    bento2Desc:
      'Macmiilka iibsada 1 Jawaan Bariis (50kg) ama 1 Kartoon Baasto (20 Bac) oo dukaanka dhigta — maalin kasta inta uu qaato ka jar ilaa ay dhammaato.',
    bento3Title: 'Lacag-bixinta & Rasiid PDF',
    bento3Desc:
      'EVC Plus, Zaad, Sahal, Caddaan, iyo Bangi. Haraagu isla markiiba wuu yaraadaa, rasiid PDF ahna hal gujin ayaad u diri kartaa.',
    bento4Title: 'Kharashyada, Saafi (Net Cash) & Awoodda Shaqaalaha',
    bento4Desc:
      'Shaqaaluhu way diiwaangelin karaan deyn iyo kharash, laakiin mulkiilaha keliya ayaa wax tirtiri kara. Si toos ah u arag lacagta soo gashay iyo kharashka ka baxay.',
    bento5Title: 'Xasuusin WhatsApp oo Af-Soomaali ah',
    bento5Desc:
      'Hal gujin ugu dir macmiilka fariin xushmad leh oo sheegaysa haraaga ku harsan, adigoon qoraal dheer qorin.',
    bento6Title: 'Kala-qaybinta Bilaha (Monthly Ledger)',
    bento6Desc:
      'Bisha cusub mar walba kor ayay taallaa; bilihii hore ee la bixiyay hoos ayay u degaan iyadoo aan wax xog ah la tirtirin.',
    compareBadge: 'ISBARBARDHIG',
    compareTitle: 'Maxay tukaanleydu uga guurayaan buugga gacanta?',
    oldTitle: 'Buugga Gacanta (Qaabkii Hore)',
    oldItems: [
      'Buuggu wuu lumi karaa, jeexmi karaa, ama biyo ayaa ku daadan kara',
      'Xisaab khaldan iyo muran macaamiisha ah dhammaadka bisha',
      'Ma ogaan kartid wadarta deynta maqan ilaa aad saacado xisaabiso',
      'Shaqaaluhu way tirtiri karaan ama beddeli karaan bogagga',
      'Ma jiro rasiid PDF ah ama xasuusin WhatsApp oo degdeg ah',
    ],
    newTitle: 'DeynBook (Qaabka Casriga ah)',
    newItems: [
      'Xogtaadu 100% cloud ammaan ah ayay ku kaydsan tahay — weligeed ma lumayso',
      'Xisaab sax ah oo hal senti uusan khaldamin + rasiid alaab-alaab ah',
      'Hal ilbiriqsi ku arag wadarta deynta, bixinta, iyo kharashyada',
      'Awood kala soocan (Owner / Manager / Employee) + Audit Log buuxa',
      'Rasiid PDF, Warbixin Excel, iyo xasuusin WhatsApp 1 gujin ah',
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
    pricingBadge: 'QIIMO-DHIMIS GAAR AH — 50% OFF',
    pricingTitle: 'Dooro Xirmada ku Habboon Tukaankaaga',
    pricingSub:
      'Ka bilow $3/bil keliya! Tukaan kasta oo cusub wuxuu helayaa 1 Bil oo Tijaabo Bilaash ah ka hor inta uusan wax bixin.',
    pricingGuarantee:
      '1 Bil Bilaash ku Tijaabi • Ku bixi EVC Plus, Zaad, ama Sahal • Xogtaadu waa 100% Ammaan',
    plans: [
      {
        name: 'Starter',
        tagline: 'Tukaan Yar',
        oldPriceMo: '$6',
        priceMo: '$3',
        oldPriceYr: '$60',
        priceYr: '$30',
        discountBadge: '50% OFF',
        limitsBadge: '200 Macmiil • 1 User',
        desc: 'Ku habboon tukaamada yaryar ee hal qof maamulo.',
        cta: 'Bilow Starter',
        highlighted: false,
        perks: [
          'Ilaa 200 Macmiil',
          '1 User (Mulkiilaha)',
          'Deymaha alaab-alaabta ah',
          'Lacag-bixinta & Rasiid PDF',
          'Xasuusinta WhatsApp',
        ],
      },
      {
        name: 'Basic',
        tagline: 'Dhexdhexaad',
        oldPriceMo: '$10',
        priceMo: '$5',
        oldPriceYr: '$100',
        priceYr: '$50',
        discountBadge: '50% OFF',
        limitsBadge: '1,000 Macmiil • 2 Users',
        desc: 'Tukaamada leh shaqaale iyo kharashyo maalinle ah.',
        cta: 'Bilow Basic',
        highlighted: false,
        perks: [
          'Ilaa 1,000 Macmiil',
          '2 Users (Owner + 1 Shaqaale)',
          'Kharashyada & Saafi (Net Cash)',
          'Warbixino PDF & Excel',
          'Taageero WhatsApp ah',
        ],
      },
      {
        name: 'Business',
        tagline: 'Ugu Caansan',
        oldPriceMo: '$12',
        priceMo: '$6',
        oldPriceYr: '$120',
        priceYr: '$60',
        discountBadge: '50% OFF',
        limitsBadge: '3,000 Macmiil • 5 Users',
        desc: 'Xirmada ugu fiican tukaamada mashquulka ah ee leh Dhigasho.',
        cta: 'Qaado Business',
        highlighted: true,
        badge: 'Ugu Caansan • 50% OFF',
        perks: [
          'Ilaa 3,000 Macmiil',
          '5 Users (Owner + Manager + Staff)',
          'Qaybta Dhigashada (Jawaan/Kartoon)',
          'Kharashyada, PDF & Excel',
          'Backup & Taageero Degdeg ah',
        ],
      },
      {
        name: 'Pro Plus',
        tagline: 'Bakhaar Weyn',
        oldPriceMo: '$15',
        priceMo: '$7.50',
        oldPriceYr: '$150',
        priceYr: '$75',
        discountBadge: '50% OFF',
        limitsBadge: 'Aan Xad Lahayn • 10 Users',
        desc: 'Bakhaarrada waaweyn iyo ganacsiyada macaamiisha badan.',
        cta: 'Qaado Pro Plus',
        highlighted: false,
        perks: [
          'Macaamiil Aan Xad Lahayn',
          'Ilaa 10 Users (Shaqaale Badan)',
          'Dhammaan Adeegyada (100% Full)',
          'Audit Logs & Xog-ilaalin sare',
          'Taageero VIP WhatsApp ah',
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
    navCompare: 'Compare',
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
    featuresTitle: 'Everything your shop needs — engineered for speed',
    featuresSub:
      'Purpose-built for real daily shop workflows — fast on mobile, accurate to the cent, and securely backed up.',
    bento1Title: 'Itemized Multi-Product Debts & Auto-Catalog',
    bento1Desc:
      'Enter every item, quantity, and price (e.g. 20kg Sugar, 3L Oil) — DeynBook sums the total automatically and saves new products to your catalog.',
    bento2Title: 'Stored Goods (Dhigasho)',
    bento2Desc:
      'Track prepaid sacks or cartons customers leave at your shop (50kg Rice, 20-pack Pasta) and deduct daily pickups until finished.',
    bento3Title: 'Payments & Instant PDF Receipts',
    bento3Desc:
      'Accept EVC Plus, Zaad, Sahal, Cash, or Bank Transfer. Balances drop instantly with downloadable PDF receipts.',
    bento4Title: 'Shop Expenses, Net Cash & Staff Permissions',
    bento4Desc:
      'Employees can record debts and daily expenses without deleting history. Owners see real Net Cash (Collections minus Expenses) in real time.',
    bento5Title: '1-Click WhatsApp Reminders',
    bento5Desc:
      'Send polite Somali or English balance reminders straight to customers on WhatsApp in one tap.',
    bento6Title: 'Monthly-Grouped Ledgers',
    bento6Desc:
      'The current month always stays cleanly on top while settled past months fold neatly below — zero data ever lost.',
    compareBadge: 'WHY SWITCH',
    compareTitle: 'Paper Notebooks vs. DeynBook',
    oldTitle: 'Paper Debt Notebook',
    oldItems: [
      'Can get lost, torn, or damaged — losing thousands in owed credit',
      'Calculation errors and disputes with customers at month-end',
      'Impossible to know total owed without hours of manual adding',
      'Staff can erase or alter pages without any audit trail',
      'No instant PDF receipts or automated WhatsApp reminders',
    ],
    newTitle: 'DeynBook Cloud Ledger',
    newItems: [
      '100% encrypted cloud storage — safe even if you lose your phone',
      'Exact cent-level integer math with itemized supermarket receipts',
      'See total owed, collections, and expenses in 1 second',
      'Strict Owner / Manager / Employee roles + full audit logs',
      '1-click PDF statements, Excel reports, and WhatsApp reminders',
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
    pricingBadge: 'LIMITED LAUNCH OFFER — 50% OFF',
    pricingTitle: 'Simple Plans Starting at Just $3/mo',
    pricingSub:
      'Every new shop starts with a 1-Month Free Trial. Upgrade anytime as your customers & staff grow.',
    pricingGuarantee:
      '30-Day Free Trial • Pay via EVC Plus, Zaad, or Sahal • 100% Cloud-Protected Data',
    plans: [
      {
        name: 'Starter',
        tagline: 'Solo Shop',
        oldPriceMo: '$6',
        priceMo: '$3',
        oldPriceYr: '$60',
        priceYr: '$30',
        discountBadge: '50% OFF',
        limitsBadge: '200 Customers • 1 User',
        desc: 'Perfect for small single-owner shops getting off paper notebooks.',
        cta: 'Start Starter',
        highlighted: false,
        perks: [
          'Up to 200 Customers',
          '1 User (Shop Owner)',
          'Itemized Multi-Product Debts',
          'Payments & PDF Receipts',
          'WhatsApp Reminders',
        ],
      },
      {
        name: 'Basic',
        tagline: 'Growing Shop',
        oldPriceMo: '$10',
        priceMo: '$5',
        oldPriceYr: '$100',
        priceYr: '$50',
        discountBadge: '50% OFF',
        limitsBadge: '1,000 Customers • 2 Users',
        desc: 'For active shops with staff and daily expense tracking.',
        cta: 'Start Basic',
        highlighted: false,
        perks: [
          'Up to 1,000 Customers',
          '2 Users (Owner + 1 Staff)',
          'Shop Expenses & Net Cash',
          'Full PDF & Excel Reports',
          'WhatsApp Support',
        ],
      },
      {
        name: 'Business',
        tagline: 'Most Popular',
        oldPriceMo: '$12',
        priceMo: '$6',
        oldPriceYr: '$120',
        priceYr: '$60',
        discountBadge: '50% OFF',
        limitsBadge: '3,000 Customers • 5 Users',
        desc: 'Our #1 plan for busy markets using Stored Goods (Dhigasho).',
        cta: 'Claim Business',
        highlighted: true,
        badge: 'Most Popular • 50% OFF',
        perks: [
          'Up to 3,000 Customers',
          '5 Users (Owner, Manager, Staff)',
          'Stored Goods (Dhigasho) Module',
          'Expenses, PDF & Excel Exports',
          'Priority Support & Backups',
        ],
      },
      {
        name: 'Pro Plus',
        tagline: 'Wholesaler',
        oldPriceMo: '$15',
        priceMo: '$7.50',
        oldPriceYr: '$150',
        priceYr: '$75',
        discountBadge: '50% OFF',
        limitsBadge: 'Unlimited • 10 Users',
        desc: 'Built for wholesalers and high-volume markets with zero limits.',
        cta: 'Claim Pro Plus',
        highlighted: false,
        perks: [
          'Unlimited Customers',
          'Up to 10 Staff Users',
          'Every DeynBook Module Included',
          'Full Audit Logs & Security',
          'VIP WhatsApp Support',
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
  const { data: cmsRes } = useGetSiteContentQuery();
  const cms = cmsRes?.data;

  const isSo = i18n.language !== 'en';
  const c = isSo ? COPY.so : COPY.en;
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');

  const heroBadge = (isSo ? cms?.heroBadgeSo : cms?.heroBadgeEn) || c.badge;
  const heroTitle1 = (isSo ? cms?.heroTitle1So : cms?.heroTitle1En) || c.heroTitle1;
  const heroTitle2 = (isSo ? cms?.heroTitle2So : cms?.heroTitle2En) || c.heroTitle2;
  const heroDesc = (isSo ? cms?.heroDescSo : cms?.heroDescEn) || c.heroDesc;
  const pricingPromo = (isSo ? cms?.pricingPromoSo : cms?.pricingPromoEn) || c.pricingBadge;
  const pricingTitle = (isSo ? cms?.pricingTitleSo : cms?.pricingTitleEn) || c.pricingTitle;
  const pricingSub = (isSo ? cms?.pricingSubSo : cms?.pricingSubEn) || c.pricingSub;
  const showTrialCard = cms?.showTrialCard ?? true;
  const trialTitle =
    (isSo ? cms?.trialTitleSo : cms?.trialTitleEn) ||
    (isSo ? 'Tijaabo Bilaash ah — 1 Bil (30 Maalmood)' : '1-Month Free Trial (30 Days)');
  const trialDesc =
    (isSo ? cms?.trialDescSo : cms?.trialDescEn) ||
    (isSo
      ? 'Tijaabi dhammaan adeegyada DeynBook tukaankaaga gudihiisa bil dhan adigoon wax lacag ah bixin — wax kaar ah looma baahna.'
      : 'Test DeynBook live in your shop for a full 30 days at $0 — no card or upfront payment required.');
  const whatsappDigits = String(cms?.whatsappPhone || '').replace(/\D/g, '');
  const whatsappSalesLink = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        isSo
          ? 'Asc, waxaan rabaa inaan ka waraysto nidaamka DeynBook ee tukaamada.'
          : 'Hello, I would like to learn more about DeynBook for my shop.'
      )}`
    : null;

  const mergedPlans = c.plans.map((fallbackPlan, idx) => {
    const cmsPlan = cms?.plans?.[idx];
    if (!cmsPlan) return fallbackPlan;
    return {
      ...fallbackPlan,
      name: cmsPlan.name || fallbackPlan.name,
      tagline: (isSo ? cmsPlan.taglineSo : cmsPlan.taglineEn) || fallbackPlan.tagline,
      oldPriceMo: cmsPlan.oldPriceMo ?? fallbackPlan.oldPriceMo,
      priceMo: cmsPlan.priceMo || fallbackPlan.priceMo,
      oldPriceYr: cmsPlan.oldPriceYr ?? fallbackPlan.oldPriceYr,
      priceYr: cmsPlan.priceYr || fallbackPlan.priceYr,
      discountBadge: cmsPlan.discountBadge ?? fallbackPlan.discountBadge,
      limitsBadge: (isSo ? cmsPlan.limitsSo : cmsPlan.limitsEn) || fallbackPlan.limitsBadge,
      desc: (isSo ? cmsPlan.descSo : cmsPlan.descEn) || fallbackPlan.desc,
      highlighted: typeof cmsPlan.highlighted === 'boolean' ? cmsPlan.highlighted : fallbackPlan.highlighted,
    };
  });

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
            <a href="#compare" className="hover:text-foreground transition-colors">
              {c.navCompare}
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
              <span>{heroBadge}</span>
            </div>

            <h1 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
              {heroTitle1}{' '}
              <span className="text-primary">{heroTitle2}</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
              {heroDesc}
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

              <div className="p-4 space-y-3">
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

      {/* REDESIGNED BENTO FEATURES SECTION */}
      <section id="features" className="py-16 sm:py-24 bg-white dark:bg-slate-900/50 border-y border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
              {c.featuresBadge}
            </span>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-foreground tracking-tight">
              {c.featuresTitle}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">{c.featuresSub}</p>
          </div>

          {/* Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Card 1: Large Itemized Debt Showcase (7 cols) */}
            <div className="lg:col-span-7 rounded-3xl border border-border bg-gradient-to-br from-white to-emerald-50/40 dark:from-slate-900 dark:to-emerald-950/20 p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-primary/40 transition-all">
              <div className="space-y-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <BookOpen className="h-5 w-5" />
                </div>
                <h3 className="font-heading text-lg sm:text-xl font-bold text-foreground">
                  {c.bento1Title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{c.bento1Desc}</p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-3.5 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-xs pb-1.5 border-b border-border">
                  <span className="font-mono font-bold text-foreground">DBT-000108</span>
                  <span className="font-bold text-amber-600 tabular-nums">+$26.50</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-secondary/60 px-3 py-2 flex justify-between">
                    <span>12kg Bariis</span>
                    <strong className="tabular-nums">$12.00</strong>
                  </div>
                  <div className="rounded-xl bg-secondary/60 px-3 py-2 flex justify-between">
                    <span>3L Saliid</span>
                    <strong className="tabular-nums">$5.50</strong>
                  </div>
                  <div className="rounded-xl bg-secondary/60 px-3 py-2 flex justify-between">
                    <span>10kg Sokor</span>
                    <strong className="tabular-nums">$9.00</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 2: Stored Goods / Dhigasho (5 cols) */}
            <div className="lg:col-span-5 rounded-3xl border border-border bg-card p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-primary/40 transition-all">
              <div className="space-y-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Archive className="h-5 w-5" />
                </div>
                <h3 className="font-heading text-lg sm:text-xl font-bold text-foreground">
                  {c.bento2Title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{c.bento2Desc}</p>
              </div>
              <div className="rounded-2xl border border-border bg-secondary/35 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground">Baasto • 1 Kartoon</span>
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    14 / 20 Bac
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                  <div className="h-full w-[70%] rounded-full bg-emerald-500" />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>{isSo ? 'Maanta laga jaray: -2 Bac' : 'Taken today: -2 Packs'}</span>
                  <span className="font-semibold text-foreground">70%</span>
                </div>
              </div>
            </div>

            {/* Card 3: Payments & Mobile Money (5 cols) */}
            <div className="lg:col-span-5 rounded-3xl border border-border bg-card p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-primary/40 transition-all">
              <div className="space-y-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CreditCard className="h-5 w-5" />
                </div>
                <h3 className="font-heading text-lg sm:text-xl font-bold text-foreground">
                  {c.bento3Title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{c.bento3Desc}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {['EVC Plus', 'Zaad', 'Sahal', 'Cash', 'Bank Transfer', 'PDF Receipt'].map((m) => (
                  <span
                    key={m}
                    className="rounded-xl border border-border bg-secondary/50 px-3 py-1.5 text-xs font-semibold text-foreground"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {/* Card 4: Dark High-Contrast Net Cash & Staff Security (7 cols) */}
            <div className="lg:col-span-7 rounded-3xl bg-[#0F172A] text-white p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-xl">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Owner • Manager • Employee
                  </span>
                </div>
                <h3 className="font-heading text-lg sm:text-xl font-bold text-white">
                  {c.bento4Title}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">{c.bento4Desc}</p>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">
                    {isSo ? 'La Helay' : 'Collected'}
                  </p>
                  <p className="mt-1 font-heading text-base sm:text-lg font-bold tabular-nums text-emerald-400">
                    $1,240
                  </p>
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">
                    {isSo ? 'Kharash' : 'Expenses'}
                  </p>
                  <p className="mt-1 font-heading text-base sm:text-lg font-bold tabular-nums text-red-400">
                    -$310
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/30 p-3">
                  <p className="text-[10px] text-emerald-200 uppercase font-semibold">
                    {isSo ? 'Saafi (Net)' : 'Net Cash'}
                  </p>
                  <p className="mt-1 font-heading text-base sm:text-lg font-bold tabular-nums text-white">
                    $930
                  </p>
                </div>
              </div>
            </div>

            {/* Card 5: WhatsApp Somali Reminder Bubble (6 cols) */}
            <div className="lg:col-span-6 rounded-3xl border border-border bg-card p-6 flex flex-col justify-between gap-4 hover:border-primary/40 transition-all">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-base font-bold text-foreground">{c.bento5Title}</h3>
                  <p className="mt-1 text-xs sm:text-sm text-muted-foreground">{c.bento5Desc}</p>
                </div>
              </div>
              <div className="rounded-2xl rounded-tl-sm bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 p-3.5 text-xs text-emerald-950 dark:text-emerald-100 leading-relaxed">
                &ldquo;Asc Maxamed, waxaan ku xasuusineynaa in lacagta deynta kugu harsan ay tahay{' '}
                <strong>$45.00</strong>. Fadlan nagu soo hagaaji marka aad awooddo. Mahadsanid.&rdquo;
              </div>
            </div>

            {/* Card 6: Monthly-Grouped Ledger (6 cols) */}
            <div className="lg:col-span-6 rounded-3xl border border-border bg-card p-6 flex flex-col justify-between gap-4 hover:border-primary/40 transition-all">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-base font-bold text-foreground">{c.bento6Title}</h3>
                  <p className="mt-1 text-xs sm:text-sm text-muted-foreground">{c.bento6Desc}</p>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-primary/10 border border-primary/25 px-3.5 py-2 font-semibold">
                  <span>December 2026</span>
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-white">
                    {isSo ? 'Bishan' : 'Active'}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3.5 py-2 text-muted-foreground">
                  <span>November 2026</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    ✓ {isSo ? 'La bixiyay' : 'Settled'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BEFORE VS AFTER COMPARISON SECTION */}
      <section id="compare" className="py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              {c.compareBadge}
            </span>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-foreground">
              {c.compareTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Old Way */}
            <div className="rounded-3xl border border-red-200/80 dark:border-red-950 bg-red-50/40 dark:bg-red-950/15 p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-100 dark:bg-red-950 text-destructive">
                  <X className="h-4 w-4" />
                </span>
                <h3 className="font-heading text-lg font-bold text-foreground">{c.oldTitle}</h3>
              </div>
              <ul className="space-y-3 text-sm text-muted-foreground">
                {c.oldItems.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <X className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* DeynBook Way */}
            <div className="rounded-3xl border-2 border-primary/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-6 sm:p-7 space-y-4 shadow-lg shadow-primary/10">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-white">
                  <Check className="h-4 w-4" />
                </span>
                <h3 className="font-heading text-lg font-bold text-foreground">{c.newTitle}</h3>
              </div>
              <ul className="space-y-3 text-sm text-foreground font-medium">
                {c.newItems.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS — 3 STEPS */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              {c.howBadge}
            </span>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground">
              {c.howTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {c.steps.map((s) => (
              <div
                key={s.num}
                className="rounded-3xl border border-border bg-card p-6 space-y-3 hover:border-primary/40 transition-colors"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-white font-heading text-sm font-extrabold shadow-sm">
                  {s.num}
                </span>
                <h3 className="font-heading text-lg font-bold text-foreground">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HIGH-CONVERTING PRICING SECTION WITH 50% DISCOUNT */}
      <section id="pricing" className="py-16 sm:py-24 bg-white dark:bg-slate-900/50 border-y border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-red-600 dark:text-red-400">
              <Flame className="h-3.5 w-3.5" />
              <span>{pricingPromo}</span>
            </div>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-foreground">
              {pricingTitle}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">{pricingSub}</p>

            {/* Monthly / Yearly Toggle */}
            <div className="pt-2 flex justify-center">
              <div className="inline-flex items-center rounded-full border border-border bg-secondary/60 p-1">
                <button
                  type="button"
                  onClick={() => setBillingPeriod('monthly')}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                    billingPeriod === 'monthly'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isSo ? 'Bille (Monthly)' : 'Monthly'}
                </button>
                <button
                  type="button"
                  onClick={() => setBillingPeriod('yearly')}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all flex items-center gap-1.5 ${
                    billingPeriod === 'yearly'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>{isSo ? 'Sanadle (Yearly)' : 'Yearly'}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      billingPeriod === 'yearly'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    }`}
                  >
                    {isSo ? '2 Bil Bilaash' : '2 Mo Free'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* 1-Month Free Trial Spotlight Card */}
          {showTrialCard && (
            <div className="rounded-3xl border-2 border-dashed border-primary/40 bg-emerald-50/60 dark:bg-emerald-950/25 p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-2xl">
                <div className="inline-flex items-center gap-2">
                  <span className="rounded-full bg-primary px-3 py-0.5 text-[11px] font-extrabold uppercase text-white">
                    {isSo ? 'BILAASH 30 MAALMOOD' : 'FREE 30 DAYS'}
                  </span>
                  <span className="font-heading text-xl sm:text-2xl font-extrabold text-primary tabular-nums">
                    {cms?.trialPriceLabel || '$0'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {isSo ? cms?.trialPeriodSo || '/ 30 maalmood' : cms?.trialPeriodEn || '/ 30 days'}
                  </span>
                </div>
                <h3 className="font-heading text-lg sm:text-xl font-bold text-foreground">
                  {trialTitle}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {trialDesc}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <Button asChild size="lg" className="rounded-full px-6 h-11 font-bold shadow-md shadow-primary/20">
                  <Link to="/register">
                    {isSo ? 'Bilow Tijaabada 1 Bil Bilaash' : 'Start 1-Month Free Trial'}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                {whatsappSalesLink && (
                  <Button asChild variant="outline" size="lg" className="rounded-full px-5 h-11 font-semibold bg-card">
                    <a href={whatsappSalesLink} target="_blank" rel="noreferrer">
                      <MessageSquare className="h-4 w-4 text-primary" />
                      WhatsApp
                    </a>
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {mergedPlans.map((p) => {
              const displayPrice = billingPeriod === 'monthly' ? p.priceMo : p.priceYr;
              const displayOldPrice = billingPeriod === 'monthly' ? p.oldPriceMo : p.oldPriceYr;
              const displayPeriod =
                billingPeriod === 'monthly'
                  ? isSo
                    ? '/ bil'
                    : '/ mo'
                  : isSo
                  ? '/ sano'
                  : '/ yr';
              return (
                <div
                  key={p.name}
                  className={`relative rounded-3xl p-5 sm:p-6 flex flex-col justify-between transition-all ${
                    p.highlighted
                      ? 'bg-gradient-to-b from-[#042F2E] via-[#064E3B] to-[#065F46] text-white shadow-[0_28px_70px_-15px_rgba(5,150,105,0.45)] ring-2 ring-emerald-400/50 lg:-translate-y-2'
                      : 'border border-border bg-card'
                  }`}
                >
                  {p.badge && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-950 shadow-md whitespace-nowrap">
                      {p.badge}
                    </span>
                  )}

                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3
                          className={`font-heading text-lg font-bold ${
                            p.highlighted ? 'text-white' : 'text-foreground'
                          }`}
                        >
                          {p.name}
                        </h3>
                        <p
                          className={`text-[11px] font-medium ${
                            p.highlighted ? 'text-emerald-200' : 'text-muted-foreground'
                          }`}
                        >
                          {p.tagline}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          p.highlighted
                            ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/30'
                            : 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900'
                        }`}
                      >
                        {p.discountBadge}
                      </span>
                    </div>

                    {/* Price + Strikethrough Old Price */}
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`font-heading text-xl font-bold line-through tabular-nums ${
                            p.highlighted ? 'text-emerald-200/60' : 'text-muted-foreground/60'
                          }`}
                        >
                          {displayOldPrice}
                        </span>
                        <span
                          className={`font-heading text-4xl font-extrabold tabular-nums tracking-tight ${
                            p.highlighted ? 'text-white' : 'text-foreground'
                          }`}
                        >
                          {displayPrice}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            p.highlighted ? 'text-emerald-200' : 'text-muted-foreground'
                          }`}
                        >
                          {displayPeriod}
                        </span>
                      </div>

                      {/* Limits Pill */}
                      <div className="mt-2">
                        <span
                          className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            p.highlighted
                              ? 'bg-white/15 text-amber-300'
                              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {p.limitsBadge}
                        </span>
                      </div>
                    </div>

                    <p
                      className={`text-xs leading-relaxed ${
                        p.highlighted ? 'text-emerald-100/85' : 'text-muted-foreground'
                      }`}
                    >
                      {p.desc}
                    </p>

                    <ul
                      className={`space-y-2 pt-3 border-t ${
                        p.highlighted ? 'border-white/15' : 'border-border'
                      }`}
                    >
                      {p.perks.map((perk) => (
                        <li
                          key={perk}
                          className={`flex items-start gap-2 text-xs ${
                            p.highlighted ? 'text-white/95' : 'text-foreground'
                          }`}
                        >
                          <Check
                            className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                              p.highlighted ? 'text-emerald-300' : 'text-primary'
                            }`}
                          />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    asChild
                    variant={p.highlighted ? 'secondary' : 'outline'}
                    className={`w-full rounded-full mt-6 h-11 font-bold text-xs sm:text-sm ${
                      p.highlighted
                        ? 'bg-white text-[#064E3B] hover:bg-emerald-50 shadow-lg'
                        : ''
                    }`}
                  >
                    <Link to="/register">
                      {p.cta}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              );
            })}
          </div>

          <p className="text-center text-xs font-medium text-muted-foreground">
            {c.pricingGuarantee}
          </p>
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
