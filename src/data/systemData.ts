import type {
  BusinessStage,
  BusinessType,
  FinancialPeriod,
  SupportedCurrency,
} from '../types/nexora';

export const SYSTEM_ROLES = [
  'Founder',
  'Business Owner',
  'Entrepreneur',
  'Investor',
  'Financial Analyst',
  'Consultant',
  'Other',
] as const;

export type SystemRoleOption = (typeof SYSTEM_ROLES)[number];

export interface CountryCityOption {
  country: string;
  countryAr: string;
  defaultCurrency: SupportedCurrency;
  cities: Array<{ en: string; ar: string }>;
}

export const SYSTEM_COUNTRIES: CountryCityOption[] = [
  {
    country: 'Egypt',
    countryAr: 'مصر',
    defaultCurrency: 'EGP',
    cities: [
      { en: 'Cairo', ar: 'القاهرة' },
      { en: 'Alexandria', ar: 'الإسكندرية' },
      { en: 'Giza', ar: 'الجيزة' },
      { en: 'New Cairo', ar: 'القاهرة الجديدة' },
      { en: 'Mansoura', ar: 'المنصورة' },
      { en: 'Tanta', ar: 'طنطا' },
    ],
  },
  {
    country: 'Saudi Arabia',
    countryAr: 'المملكة العربية السعودية',
    defaultCurrency: 'SAR',
    cities: [
      { en: 'Riyadh', ar: 'الرياض' },
      { en: 'Jeddah', ar: 'جدة' },
      { en: 'Dammam', ar: 'الدمام' },
      { en: 'Khobar', ar: 'الخبر' },
    ],
  },
  {
    country: 'United Arab Emirates',
    countryAr: 'الإمارات العربية المتحدة',
    defaultCurrency: 'AED',
    cities: [
      { en: 'Dubai', ar: 'دبي' },
      { en: 'Abu Dhabi', ar: 'أبوظبي' },
      { en: 'Sharjah', ar: 'الشارقة' },
    ],
  },
  {
    country: 'Kuwait',
    countryAr: 'الكويت',
    defaultCurrency: 'KWD',
    cities: [{ en: 'Kuwait City', ar: 'مدينة الكويت' }],
  },
  {
    country: 'Qatar',
    countryAr: 'قطر',
    defaultCurrency: 'QAR',
    cities: [{ en: 'Doha', ar: 'الدوحة' }],
  },
  {
    country: 'Jordan',
    countryAr: 'الأردن',
    defaultCurrency: 'USD',
    cities: [{ en: 'Amman', ar: 'عمّان' }],
  },
  {
    country: 'United Kingdom',
    countryAr: 'المملكة المتحدة',
    defaultCurrency: 'GBP',
    cities: [
      { en: 'London', ar: 'لندن' },
      { en: 'Manchester', ar: 'مانشستر' },
    ],
  },
  {
    country: 'United States',
    countryAr: 'الولايات المتحدة',
    defaultCurrency: 'USD',
    cities: [
      { en: 'New York', ar: 'نيويورك' },
      { en: 'San Francisco', ar: 'سان فرانسيسكو' },
      { en: 'Austin', ar: 'أوستن' },
    ],
  },
  {
    country: 'Germany',
    countryAr: 'ألمانيا',
    defaultCurrency: 'EUR',
    cities: [
      { en: 'Berlin', ar: 'برلين' },
      { en: 'Munich', ar: 'ميونخ' },
    ],
  },
];

export interface IndustryDefinition {
  id: string;
  en: string;
  ar: string;
  categories: Array<{ en: string; ar: string }>;
  defaultUnit: string;
  defaultType: BusinessType;
}

export const SYSTEM_INDUSTRIES: IndustryDefinition[] = [
  {
    id: 'fb',
    en: 'Food & Beverage',
    ar: 'الأغذية والمشروبات',
    defaultUnit: 'cup',
    defaultType: 'Physical',
    categories: [
      { en: 'Specialty Coffee & Beverages', ar: 'القهوة المختصة والمشروبات' },
      { en: 'Restaurant & Fast Casual', ar: 'المطاعم والوجبات السريعة' },
      { en: 'Cloud Kitchen & Meal Prep', ar: 'المطابخ السحابية واشتراكات الوجبات' },
      { en: 'Bakery & Desserts', ar: 'المخابز والحلويات' },
    ],
  },
  {
    id: 'retail',
    en: 'Retail & Consumer Goods',
    ar: 'التجزئة والمنتجات الاستهلاكية',
    defaultUnit: 'order',
    defaultType: 'Hybrid',
    categories: [
      { en: 'Specialty Boutique', ar: 'متجر متخصص' },
      { en: 'Fashion & Apparel', ar: 'الأزياء والملابس' },
      { en: 'Beauty & Personal Care', ar: 'التجميل والعناية الشخصية' },
      { en: 'Home & Lifestyle', ar: 'المنزل ونمط الحياة' },
    ],
  },
  {
    id: 'ecommerce',
    en: 'E-Commerce & Digital Brands',
    ar: 'التجارة الإلكترونية والعلامات الرقمية',
    defaultUnit: 'order',
    defaultType: 'Online',
    categories: [
      { en: 'Direct-to-Consumer Store', ar: 'متجر إلكتروني مباشر للمستهلك' },
      { en: 'Subscription Box', ar: 'صناديق الاشتراكات الشهرية' },
      { en: 'Marketplace Seller', ar: 'البائع عبر المنصات التجارية' },
    ],
  },
  {
    id: 'services',
    en: 'Professional & Creative Services',
    ar: 'الخدمات المهنية والإبداعية',
    defaultUnit: 'retainer',
    defaultType: 'Online',
    categories: [
      { en: 'Marketing & Media Studio', ar: 'استوديو تسويق ومحتوى' },
      { en: 'Consulting & Advisory', ar: 'الاستشارات والأعمال' },
      { en: 'Software & Automation Agency', ar: 'وكالة برمجيات وأتمتة' },
    ],
  },
  {
    id: 'fitness',
    en: 'Fitness, Wellness & Clinics',
    ar: 'اللياقة والعافية والعيادات',
    defaultUnit: 'session',
    defaultType: 'Physical',
    categories: [
      { en: 'Boutique Fitness & Pilates', ar: 'استوديو لياقة وبيلاتس' },
      { en: 'Health & Nutrition Practice', ar: 'عيادة صحة وتغذية' },
    ],
  },
  {
    id: 'logistics',
    en: 'Education, Co-Working & Operations',
    ar: 'التعليم ومساحات العمل والعمليات',
    defaultUnit: 'seat',
    defaultType: 'Hybrid',
    categories: [
      { en: 'Co-Working & Studio Space', ar: 'مساحة عمل مشتركة' },
      { en: 'Training & Workshops', ar: 'التدريب وورش العمل' },
      { en: 'B2B Supply & Distribution', ar: 'التوريد والتوزيع للشركات' },
    ],
  },
];

export const SYSTEM_BUSINESS_STAGES: BusinessStage[] = [
  'Idea',
  'Startup',
  'Operating',
  'Growing',
  'Expanding',
];

export const SYSTEM_FINANCIAL_UNITS = [
  'unit',
  'cup',
  'meal',
  'order',
  'retainer',
  'session',
  'seat',
] as const;

export const SYSTEM_PROJECTION_PERIODS: FinancialPeriod[] = [
  'monthly',
  'quarterly',
  'annual',
];
