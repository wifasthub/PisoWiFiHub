export type AffiliatePlatformName = 'Shopee' | 'Lazada' | 'Amazon' | 'Other';
export type ProductAvailability = 'in_stock' | 'limited_stock' | 'out_of_stock' | 'preorder';
export type ArticleType = 'guide' | 'blog' | 'review';
export type BannerPlacement = 'top' | 'mid' | 'deals';
export type UserRole = 'customer' | 'editor' | 'admin';
export type UserStatus = 'active' | 'suspended';

// Volumetric bounds synchronized with firebase-blueprint.json & firestore.rules
export const SCHEMA_LIMITS = {
  PRODUCT_NAME_MAX: 180,
  SLUG_MAX: 200,
  SLUG_PATTERN: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
  DESCRIPTION_MAX: 8000,
  SPEC_MAX_ITEMS: 40,
  IMAGE_MAX_ITEMS: 12,
  URL_MAX: 1000,
  MERCHANT_MAX: 120,
  SEO_TITLE_MAX: 160,
  SEO_DESC_MAX: 320,
  SEO_KEYWORDS_MAX: 300,
  CATEGORY_NAME_MAX: 100,
  CATEGORY_DESC_MAX: 500,
  ARTICLE_TITLE_MAX: 200,
  ARTICLE_EXCERPT_MAX: 600,
  ARTICLE_CONTENT_MAX: 30000,
} as const;

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  specifications: ProductSpec[];
  images: string[];
  category: string;
  subcategory?: string;
  regularPrice: number;
  discountedPrice: number;
  discountPercentage: number;
  merchantName: string;
  affiliatePlatform: AffiliatePlatformName;
  affiliateUrl: string;
  originalUrl?: string;
  rating?: number;
  reviewCount?: number;
  availability: ProductAvailability;
  featured: boolean;
  trending: boolean;
  isDeal: boolean;
  dealExpiresAt?: string;
  published: boolean;
  publishAt?: string;
  clickCount: number;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  createdAt?: string;
  updatedAt?: string;
  fromFirestore?: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  iconName?: string;
  order: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AffiliatePlatform {
  id: string;
  name: string;
  slug: string;
  approvedDomains: string[];
  defaultMerchant?: string;
  disclosureNote?: string;
  active: boolean;
  clickCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClickEvent {
  id: string;
  productId: string;
  productName?: string;
  category?: string;
  platform: AffiliatePlatformName;
  merchantName: string;
  referrer?: string;
  sourcePage?: string;
  createdAt?: string;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  type: ArticleType;
  category?: string;
  coverImage?: string;
  authorName?: string;
  relatedProductIds?: string[];
  published: boolean;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HomepageSection {
  id: string;
  key: string;
  title: string;
  description?: string;
  order: number;
  visible: boolean;
  filterCategory?: string;
  maxItems?: number;
  featuredProductIds?: string[];
  updatedAt?: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  ctaText?: string;
  ctaUrl?: string;
  placement: BannerPlacement;
  active: boolean;
  order: number;
  updatedAt?: string;
}

export interface NavItem {
  id: string;
  label: string;
  path: string;
  order: number;
  visible: boolean;
  updatedAt?: string;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  logoUrl?: string;
  faviconUrl?: string;
  contactEmail: string;
  currencySymbol: string;
  currencyCode: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl?: string;
  heroButtonText: string;
  heroButtonUrl: string;
  affiliateDisclosure: string;
  seoDefaultTitle?: string;
  seoDefaultDescription?: string;
  footerContent?: string;
  facebookUrl?: string;
  youtubeUrl?: string;
  tiktokUrl?: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminRecord {
  uid: string;
  email: string;
  role: 'super_admin' | 'admin' | 'editor';
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  summary: string;
  createdAt?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAt?: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  productName: string;
  reviewerName: string;
  rating: number;
  pros?: string;
  cons?: string;
  verdict: string;
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type VisitorDeviceType = 'Desktop' | 'Mobile' | 'Tablet';
export type VisitorSessionStatus = 'active' | 'idle' | 'offline';

export interface VisitorSession {
  id: string;
  sessionId: string;
  currentPath: string;
  pageTitle: string;
  deviceType: VisitorDeviceType;
  referrerHost?: string;
  screenLabel?: string;
  status: VisitorSessionStatus;
  pageViews: number;
  enteredAt?: string;
  lastSeenAt?: string;
}

