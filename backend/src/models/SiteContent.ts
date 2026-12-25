import mongoose, { Document, Schema } from 'mongoose';

export interface ISitePlan {
  id: string;
  name: string;
  taglineSo: string;
  taglineEn: string;
  oldPriceMo: string;
  priceMo: string;
  oldPriceYr: string;
  priceYr: string;
  discountBadge: string;
  limitsSo: string;
  limitsEn: string;
  descSo: string;
  descEn: string;
  highlighted: boolean;
  badgeSo?: string;
  badgeEn?: string;
}

export interface ISiteContent extends Document {
  key: string; // singleton 'default'
  brandName: string;
  whatsappPhone: string;
  supportEmail: string;
  heroBadgeSo: string;
  heroBadgeEn: string;
  heroTitle1So: string;
  heroTitle2So: string;
  heroDescSo: string;
  heroTitle1En: string;
  heroTitle2En: string;
  heroDescEn: string;
  pricingPromoSo: string;
  pricingPromoEn: string;
  pricingTitleSo: string;
  pricingTitleEn: string;
  pricingSubSo: string;
  pricingSubEn: string;
  showTrialCard: boolean;
  trialTitleSo: string;
  trialTitleEn: string;
  trialPriceLabel: string;
  trialPeriodSo: string;
  trialPeriodEn: string;
  trialDescSo: string;
  trialDescEn: string;
  plans: ISitePlan[];
  updatedAt: Date;
}

export const DEFAULT_SITE_CONTENT = {
  key: 'default',
  brandName: 'DeynBook',
  whatsappPhone: '+252615000000',
  supportEmail: 'support@deynbook.so',
  heroBadgeSo: 'Nidaamka #1 ee Maamulka Deymaha Tukaamada Soomaaliya',
  heroBadgeEn: '#1 Debt & Credit Ledger for Modern Shops',
  heroTitle1So: 'Deymaha Tukaankaaga Hal Meel Ku Maamul —',
  heroTitle2So: "Buug La'aan, Khalad La'aan.",
  heroDescSo:
    'DeynBook wuxuu tukaamada, bakhaarrada, iyo ganacsiyada yaryar ka caawiyaa diiwaangelinta deymaha alaab-alaabta ah, dhigashada macaamiisha (jawaan/kartoon), lacag-bixinta, kharashyada, iyo xasuusinta WhatsApp — toos mobile-kaaga.',
  heroTitle1En: 'Manage Your Shop Debts in One Place —',
  heroTitle2En: 'No Paper Books, Zero Errors.',
  heroDescEn:
    'DeynBook helps shops and wholesalers track itemized customer debts, prepaid stored goods (sacks & cartons), payments, daily expenses, and WhatsApp reminders — right from your phone.',
  pricingPromoSo: 'QIIMO-DHIMIS GAAR AH — 50% OFF',
  pricingPromoEn: 'LIMITED LAUNCH OFFER — 50% OFF',
  pricingTitleSo: 'Dooro Xirmada ku Habboon Tukaankaaga',
  pricingTitleEn: 'Simple Plans Starting at Just $3/mo',
  pricingSubSo:
    'Ka bilow 1 Bil oo Tijaabo Bilaash ah, kaddibna dooro xirmada tukaankaaga ku habboon ($3 ilaa $7.50).',
  pricingSubEn:
    'Start with a full 1-Month Free Trial, then pick the plan that fits your shop ($3 to $7.50).',
  showTrialCard: true,
  trialTitleSo: 'Tijaabo Bilaash ah — 1 Bil (30 Maalmood)',
  trialTitleEn: '1-Month Free Trial (30 Days)',
  trialPriceLabel: '$0',
  trialPeriodSo: '/ 30 maalmood',
  trialPeriodEn: '/ 30 days',
  trialDescSo:
    'Tijaabi dhammaan adeegyada DeynBook tukaankaaga gudihiisa bil dhan adigoon wax lacag ah bixin — wax kaar ah looma baahna.',
  trialDescEn:
    'Test DeynBook live in your shop for a full 30 days at $0 — no card or upfront payment required.',
  plans: [
    {
      id: 'STARTER',
      name: 'Starter',
      taglineSo: 'Tukaan Yar',
      taglineEn: 'Solo Shop',
      oldPriceMo: '$6',
      priceMo: '$3',
      oldPriceYr: '$60',
      priceYr: '$30',
      discountBadge: '50% OFF',
      limitsSo: '200 Macmiil • 1 User',
      limitsEn: '200 Customers • 1 User',
      descSo: 'Ku habboon tukaamada yaryar ee hal qof maamulo.',
      descEn: 'Perfect for small single-owner shops getting off paper notebooks.',
      highlighted: false,
      badgeSo: '',
      badgeEn: '',
    },
    {
      id: 'BASIC',
      name: 'Basic',
      taglineSo: 'Dhexdhexaad',
      taglineEn: 'Growing Shop',
      oldPriceMo: '$10',
      priceMo: '$5',
      oldPriceYr: '$100',
      priceYr: '$50',
      discountBadge: '50% OFF',
      limitsSo: '1,000 Macmiil • 2 Users',
      limitsEn: '1,000 Customers • 2 Users',
      descSo: 'Tukaamada leh shaqaale iyo kharashyo maalinle ah.',
      descEn: 'For active shops with staff and daily expense tracking.',
      highlighted: false,
      badgeSo: '',
      badgeEn: '',
    },
    {
      id: 'BUSINESS',
      name: 'Business',
      taglineSo: 'Ugu Caansan',
      taglineEn: 'Most Popular',
      oldPriceMo: '$12',
      priceMo: '$6',
      oldPriceYr: '$120',
      priceYr: '$60',
      discountBadge: '50% OFF',
      limitsSo: '3,000 Macmiil • 5 Users',
      limitsEn: '3,000 Customers • 5 Users',
      descSo: 'Xirmada ugu fiican tukaamada mashquulka ah ee leh Dhigasho.',
      descEn: 'Our #1 plan for busy markets using Stored Goods (Dhigasho).',
      highlighted: true,
      badgeSo: 'Ugu Caansan • 50% OFF',
      badgeEn: 'Most Popular • 50% OFF',
    },
    {
      id: 'PRO_PLUS',
      name: 'Pro Plus',
      taglineSo: 'Bakhaar Weyn',
      taglineEn: 'Wholesaler',
      oldPriceMo: '$15',
      priceMo: '$7.50',
      oldPriceYr: '$150',
      priceYr: '$75',
      discountBadge: '50% OFF',
      limitsSo: 'Aan Xad Lahayn • 10 Users',
      limitsEn: 'Unlimited • 10 Users',
      descSo: 'Bakhaarrada waaweyn iyo ganacsiyada macaamiisha badan.',
      descEn: 'Built for wholesalers and high-volume markets with zero limits.',
      highlighted: false,
      badgeSo: '',
      badgeEn: '',
    },
  ] as ISitePlan[],
};

const sitePlanSchema = new Schema<ISitePlan>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    taglineSo: { type: String, default: '' },
    taglineEn: { type: String, default: '' },
    oldPriceMo: { type: String, default: '' },
    priceMo: { type: String, required: true },
    oldPriceYr: { type: String, default: '' },
    priceYr: { type: String, required: true },
    discountBadge: { type: String, default: '' },
    limitsSo: { type: String, default: '' },
    limitsEn: { type: String, default: '' },
    descSo: { type: String, default: '' },
    descEn: { type: String, default: '' },
    highlighted: { type: Boolean, default: false },
    badgeSo: { type: String, default: '' },
    badgeEn: { type: String, default: '' },
  },
  { _id: false }
);

const siteContentSchema = new Schema<ISiteContent>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    brandName: { type: String, default: DEFAULT_SITE_CONTENT.brandName },
    whatsappPhone: { type: String, default: DEFAULT_SITE_CONTENT.whatsappPhone },
    supportEmail: { type: String, default: DEFAULT_SITE_CONTENT.supportEmail },
    heroBadgeSo: { type: String, default: DEFAULT_SITE_CONTENT.heroBadgeSo },
    heroBadgeEn: { type: String, default: DEFAULT_SITE_CONTENT.heroBadgeEn },
    heroTitle1So: { type: String, default: DEFAULT_SITE_CONTENT.heroTitle1So },
    heroTitle2So: { type: String, default: DEFAULT_SITE_CONTENT.heroTitle2So },
    heroDescSo: { type: String, default: DEFAULT_SITE_CONTENT.heroDescSo },
    heroTitle1En: { type: String, default: DEFAULT_SITE_CONTENT.heroTitle1En },
    heroTitle2En: { type: String, default: DEFAULT_SITE_CONTENT.heroTitle2En },
    heroDescEn: { type: String, default: DEFAULT_SITE_CONTENT.heroDescEn },
    pricingPromoSo: { type: String, default: DEFAULT_SITE_CONTENT.pricingPromoSo },
    pricingPromoEn: { type: String, default: DEFAULT_SITE_CONTENT.pricingPromoEn },
    pricingTitleSo: { type: String, default: DEFAULT_SITE_CONTENT.pricingTitleSo },
    pricingTitleEn: { type: String, default: DEFAULT_SITE_CONTENT.pricingTitleEn },
    pricingSubSo: { type: String, default: DEFAULT_SITE_CONTENT.pricingSubSo },
    pricingSubEn: { type: String, default: DEFAULT_SITE_CONTENT.pricingSubEn },
    showTrialCard: { type: Boolean, default: true },
    trialTitleSo: { type: String, default: DEFAULT_SITE_CONTENT.trialTitleSo },
    trialTitleEn: { type: String, default: DEFAULT_SITE_CONTENT.trialTitleEn },
    trialPriceLabel: { type: String, default: DEFAULT_SITE_CONTENT.trialPriceLabel },
    trialPeriodSo: { type: String, default: DEFAULT_SITE_CONTENT.trialPeriodSo },
    trialPeriodEn: { type: String, default: DEFAULT_SITE_CONTENT.trialPeriodEn },
    trialDescSo: { type: String, default: DEFAULT_SITE_CONTENT.trialDescSo },
    trialDescEn: { type: String, default: DEFAULT_SITE_CONTENT.trialDescEn },
    plans: { type: [sitePlanSchema], default: () => DEFAULT_SITE_CONTENT.plans },
  },
  { timestamps: true }
);

export const SiteContent = mongoose.model<ISiteContent>('SiteContent', siteContentSchema);
