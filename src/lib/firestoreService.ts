import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  DEFAULT_AFFILIATE_PLATFORMS,
  DEFAULT_ARTICLES,
  DEFAULT_BANNERS,
  DEFAULT_CATEGORIES,
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_NAV_ITEMS,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
  DEFAULT_SITE_SETTINGS,
} from '../data/seedDefaults';
import type {
  AdminLog,
  AdminRecord,
  AffiliatePlatform,
  AffiliatePlatformName,
  Article,
  Banner,
  Category,
  ClickEvent,
  ContactMessage,
  HomepageSection,
  NavItem,
  Product,
  ProductReview,
  SiteSettings,
  UserProfile,
} from '../types/models';
import { SCHEMA_LIMITS } from '../types/models';
import { auth, db, handleFirestoreError, OperationType, storage } from './firebase';
import { extractAffiliateLinkMetadata, type LinkMetadataPreview } from './linkMetadata';
export type { LinkMetadataPreview };

function tsToIso(val: unknown): string | undefined {
  if (!val) return undefined;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    const s = (val as { seconds: number }).seconds;
    return new Date(s * 1000).toISOString();
  }
  return undefined;
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'item';
}

export function makeSafeId(prefix: string, raw?: string): string {
  const base = (raw || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 90);
  return `${prefix}_${base}`.slice(0, 128);
}

function sanitizeUrl(url: string | undefined, allowEmpty = true): string {
  const trimmed = (url || '').trim().slice(0, SCHEMA_LIMITS.URL_MAX);
  if (!trimmed) return allowEmpty ? '' : 'https://shopee.ph';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/')
  ) {
    return trimmed;
  }
  return allowEmpty ? '' : 'https://shopee.ph';
}

function sanitizeHttpsUrl(url: string): string {
  const trimmed = url.trim().slice(0, SCHEMA_LIMITS.URL_MAX);
  if (trimmed.startsWith('https://')) return trimmed;
  throw new Error('Affiliate URL must start with https://');
}

export async function logAdminAction(
  action: string,
  targetType: string,
  summary: string,
  targetId?: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const logId = makeSafeId('log');
  const path = `adminLogs/${logId}`;
  try {
    await setDoc(doc(db, 'adminLogs', logId), {
      actorUid: user.uid,
      actorEmail: (user.email || 'admin').slice(0, 160),
      action: action.slice(0, 120),
      targetType: targetType.slice(0, 60),
      ...(targetId ? { targetId: targetId.slice(0, 128) } : {}),
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function uploadImageToStorage(
  file: File,
  folder: 'products' | 'categories' | 'articles' | 'banners' | 'branding'
): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Unsupported image format. Please upload JPG, PNG, WebP, GIF, or SVG.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image exceeds the 5MB maximum file size.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const storageRef = ref(storage, `public/${folder}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

// --- Public Reads ---

export async function fetchPublicStoreData() {
  try {
    const [
      settingsSnap,
      catSnap,
      prodSnap,
      artSnap,
      secSnap,
      bannerSnap,
      navSnap,
      platSnap,
      revSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'siteSettings', 'main')),
      getDocs(query(collection(db, 'categories'), where('active', '==', true), limit(50))),
      getDocs(query(collection(db, 'products'), where('published', '==', true), limit(100))),
      getDocs(query(collection(db, 'articles'), where('published', '==', true), limit(60))),
      getDocs(query(collection(db, 'homepageSections'), where('visible', '==', true), limit(30))),
      getDocs(query(collection(db, 'banners'), where('active', '==', true), limit(20))),
      getDocs(query(collection(db, 'navItems'), where('visible', '==', true), limit(20))),
      getDocs(query(collection(db, 'affiliatePlatforms'), where('active', '==', true), limit(20))),
      getDocs(query(collection(db, 'reviews'), where('published', '==', true), limit(50))),
    ]);

    const hasSeededProducts = !prodSnap.empty;
    const hasSeededSettings = settingsSnap.exists();

    const siteSettings: SiteSettings = hasSeededSettings
      ? ({ ...DEFAULT_SITE_SETTINGS, ...settingsSnap.data(), updatedAt: tsToIso(settingsSnap.data().updatedAt) } as SiteSettings)
      : DEFAULT_SITE_SETTINGS;

    const categories: Category[] = !catSnap.empty
      ? catSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Category, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .sort((a, b) => a.order - b.order)
      : DEFAULT_CATEGORIES;

    const products: Product[] = !prodSnap.empty
      ? prodSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
          fromFirestore: true,
        }))
      : DEFAULT_PRODUCTS;

    const articles: Article[] = !artSnap.empty
      ? artSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Article, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
      : DEFAULT_ARTICLES;

    const homepageSections: HomepageSection[] = !secSnap.empty
      ? secSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<HomepageSection, 'id'>),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .sort((a, b) => a.order - b.order)
      : DEFAULT_HOMEPAGE_SECTIONS;

    const banners: Banner[] = !bannerSnap.empty
      ? bannerSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Banner, 'id'>),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .sort((a, b) => a.order - b.order)
      : DEFAULT_BANNERS;

    const navItems: NavItem[] = !navSnap.empty
      ? navSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NavItem, 'id'>),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .sort((a, b) => a.order - b.order)
      : DEFAULT_NAV_ITEMS;

    const affiliatePlatforms: AffiliatePlatform[] = !platSnap.empty
      ? platSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AffiliatePlatform, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
      : DEFAULT_AFFILIATE_PLATFORMS;

    const reviews: ProductReview[] = !revSnap.empty
      ? revSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProductReview, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
      : DEFAULT_REVIEWS;

    return {
      isSeededInFirestore: hasSeededProducts || hasSeededSettings,
      siteSettings,
      categories,
      products,
      articles,
      homepageSections,
      banners,
      navItems,
      affiliatePlatforms,
      reviews,
    };
  } catch {
    return {
      isSeededInFirestore: false,
      siteSettings: DEFAULT_SITE_SETTINGS,
      categories: DEFAULT_CATEGORIES,
      products: DEFAULT_PRODUCTS,
      articles: DEFAULT_ARTICLES,
      homepageSections: DEFAULT_HOMEPAGE_SECTIONS,
      banners: DEFAULT_BANNERS,
      navItems: DEFAULT_NAV_ITEMS,
      affiliatePlatforms: DEFAULT_AFFILIATE_PLATFORMS,
      reviews: DEFAULT_REVIEWS,
    };
  }
}

// --- Admin Reads ---

export async function fetchAllAdminData() {
  const emptyDocs = { docs: [] as Array<{ id: string; data: () => Record<string, unknown> }> };
  const safeDocs = async (promise: Promise<{ docs: Array<{ id: string; data: () => Record<string, unknown> }> }>) => {
    try {
      return await promise;
    } catch {
      return emptyDocs;
    }
  };

  const [
    prodSnap,
    catSnap,
    artSnap,
    secSnap,
    bannerSnap,
    navSnap,
    platSnap,
    clicksSnap,
    logsSnap,
    usersSnap,
    adminsSnap,
    messagesSnap,
    subsSnap,
    reviewsSnap,
  ] = await Promise.all([
    safeDocs(getDocs(query(collection(db, 'products'), limit(200)))),
    safeDocs(getDocs(query(collection(db, 'categories'), limit(100)))),
    safeDocs(getDocs(query(collection(db, 'articles'), limit(100)))),
    safeDocs(getDocs(query(collection(db, 'homepageSections'), limit(40)))),
    safeDocs(getDocs(query(collection(db, 'banners'), limit(30)))),
    safeDocs(getDocs(query(collection(db, 'navItems'), limit(30)))),
    safeDocs(getDocs(query(collection(db, 'affiliatePlatforms'), limit(30)))),
    safeDocs(getDocs(query(collection(db, 'clicks'), orderBy('createdAt', 'desc'), limit(200)))),
    safeDocs(getDocs(query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'), limit(50)))),
    safeDocs(getDocs(query(collection(db, 'users'), limit(100)))),
    safeDocs(getDocs(query(collection(db, 'admins'), limit(50)))),
    safeDocs(getDocs(query(collection(db, 'contactMessages'), orderBy('createdAt', 'desc'), limit(50)))),
    safeDocs(getDocs(query(collection(db, 'newsletterSubscribers'), orderBy('createdAt', 'desc'), limit(100)))),
    safeDocs(getDocs(query(collection(db, 'reviews'), limit(100)))),
  ]);

  return {
    products: prodSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Product, 'id'>),
      createdAt: tsToIso(d.data().createdAt),
      updatedAt: tsToIso(d.data().updatedAt),
      fromFirestore: true,
    })),
    categories: catSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Category, 'id'>),
        createdAt: tsToIso(d.data().createdAt),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => a.order - b.order),
    articles: artSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Article, 'id'>),
      createdAt: tsToIso(d.data().createdAt),
      updatedAt: tsToIso(d.data().updatedAt),
    })),
    homepageSections: secSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<HomepageSection, 'id'>),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => a.order - b.order),
    banners: bannerSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Banner, 'id'>),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => a.order - b.order),
    navItems: navSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NavItem, 'id'>),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => a.order - b.order),
    affiliatePlatforms: platSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AffiliatePlatform, 'id'>),
      createdAt: tsToIso(d.data().createdAt),
      updatedAt: tsToIso(d.data().updatedAt),
    })),
    clicks: clicksSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ClickEvent, 'id'>),
      createdAt: tsToIso(d.data().createdAt),
    })),
    adminLogs: logsSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AdminLog, 'id'>),
      createdAt: tsToIso(d.data().createdAt),
    })),
    users: usersSnap.docs.map((d) => ({
      ...(d.data() as unknown as UserProfile),
      uid: d.id,
      createdAt: tsToIso(d.data().createdAt),
      updatedAt: tsToIso(d.data().updatedAt),
    })),
    admins: adminsSnap.docs.map((d) => ({
      ...(d.data() as unknown as AdminRecord),
      uid: d.id,
      createdAt: tsToIso(d.data().createdAt),
      updatedAt: tsToIso(d.data().updatedAt),
    })),
    contactMessages: messagesSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ContactMessage, 'id'>),
      createdAt: tsToIso(d.data().createdAt),
    })),
    subscribers: subsSnap.docs.map((d) => ({
      id: d.id,
      email: String(d.data().email || ''),
      source: String(d.data().source || ''),
      createdAt: tsToIso(d.data().createdAt),
    })),
    reviews: reviewsSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProductReview, 'id'>),
      createdAt: tsToIso(d.data().createdAt),
      updatedAt: tsToIso(d.data().updatedAt),
    })),
  };
}

// --- Seed Initial Catalog (Admin Only Action) ---

export async function seedCatalogToFirestore(): Promise<void> {
  const batch1 = writeBatch(db);
  batch1.set(doc(db, 'siteSettings', 'main'), {
    ...DEFAULT_SITE_SETTINGS,
    updatedAt: serverTimestamp(),
  });

  for (const cat of DEFAULT_CATEGORIES) {
    batch1.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      imageUrl: cat.imageUrl || '',
      iconName: cat.iconName || 'Package',
      order: cat.order,
      active: cat.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const plat of DEFAULT_AFFILIATE_PLATFORMS) {
    batch1.set(doc(db, 'affiliatePlatforms', plat.id), {
      name: plat.name,
      slug: plat.slug,
      approvedDomains: plat.approvedDomains,
      defaultMerchant: plat.defaultMerchant || '',
      disclosureNote: plat.disclosureNote || '',
      active: plat.active,
      clickCount: plat.clickCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const nav of DEFAULT_NAV_ITEMS) {
    batch1.set(doc(db, 'navItems', nav.id), {
      label: nav.label,
      path: nav.path,
      order: nav.order,
      visible: nav.visible,
      updatedAt: serverTimestamp(),
    });
  }

  for (const sec of DEFAULT_HOMEPAGE_SECTIONS) {
    batch1.set(doc(db, 'homepageSections', sec.id), {
      key: sec.key,
      title: sec.title,
      description: sec.description || '',
      order: sec.order,
      visible: sec.visible,
      ...(sec.filterCategory ? { filterCategory: sec.filterCategory } : {}),
      ...(sec.maxItems ? { maxItems: sec.maxItems } : {}),
      updatedAt: serverTimestamp(),
    });
  }

  for (const banner of DEFAULT_BANNERS) {
    batch1.set(doc(db, 'banners', banner.id), {
      title: banner.title,
      subtitle: banner.subtitle || '',
      ctaText: banner.ctaText || '',
      ctaUrl: banner.ctaUrl || '',
      placement: banner.placement,
      active: banner.active,
      order: banner.order,
      updatedAt: serverTimestamp(),
    });
  }

  await batch1.commit();

  const batch2 = writeBatch(db);
  for (const prod of DEFAULT_PRODUCTS) {
    batch2.set(doc(db, 'products', prod.id), {
      name: prod.name,
      slug: prod.slug,
      description: prod.description,
      specifications: prod.specifications,
      images: prod.images,
      category: prod.category,
      subcategory: prod.subcategory || '',
      regularPrice: prod.regularPrice,
      discountedPrice: prod.discountedPrice,
      discountPercentage: prod.discountPercentage,
      merchantName: prod.merchantName,
      affiliatePlatform: prod.affiliatePlatform,
      affiliateUrl: prod.affiliateUrl,
      originalUrl: prod.originalUrl || '',
      rating: prod.rating ?? 0,
      reviewCount: prod.reviewCount ?? 0,
      availability: prod.availability,
      featured: prod.featured,
      trending: prod.trending,
      isDeal: prod.isDeal,
      ...(prod.dealExpiresAt ? { dealExpiresAt: prod.dealExpiresAt } : {}),
      published: prod.published,
      clickCount: prod.clickCount,
      seoTitle: prod.seoTitle || '',
      seoDescription: prod.seoDescription || '',
      seoKeywords: prod.seoKeywords || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const art of DEFAULT_ARTICLES) {
    batch2.set(doc(db, 'articles', art.id), {
      title: art.title,
      slug: art.slug,
      excerpt: art.excerpt,
      content: art.content,
      type: art.type,
      category: art.category || '',
      coverImage: art.coverImage || '',
      authorName: art.authorName || 'PisoWiFiHub Editorial',
      relatedProductIds: art.relatedProductIds || [],
      published: art.published,
      seoTitle: art.seoTitle || '',
      seoDescription: art.seoDescription || '',
      seoKeywords: art.seoKeywords || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const rev of DEFAULT_REVIEWS) {
    batch2.set(doc(db, 'reviews', rev.id), {
      productId: rev.productId,
      productName: rev.productName,
      reviewerName: rev.reviewerName,
      rating: rev.rating,
      pros: rev.pros || '',
      cons: rev.cons || '',
      verdict: rev.verdict,
      published: rev.published,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await batch2.commit();
  await logAdminAction('SEED_CATALOG', 'system', 'Initialized default PisoWiFiHub PH catalog and settings in Firestore');
}

// --- Product CRUD ---

export async function saveProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !product.id;
  const id = product.id || makeSafeId('prod', slugify(product.name));
  const path = `products/${id}`;
  const regular = Math.max(0, Number(product.regularPrice) || 0);
  const discounted = Math.max(0, Number(product.discountedPrice) || 0);
  const calcDiscount =
    regular > discounted && regular > 0
      ? Math.min(99, Math.round(((regular - discounted) / regular) * 100))
      : Math.min(99, Math.max(0, Math.round(Number(product.discountPercentage) || 0)));

  const cleanImages = (product.images || [])
    .map((img) => sanitizeUrl(img, false))
    .filter(Boolean)
    .slice(0, SCHEMA_LIMITS.IMAGE_MAX_ITEMS);
  if (cleanImages.length === 0) {
    cleanImages.push('/src/assets/images/product_pisowifi_vendo_1796485525538.jpg');
  }

  const payload = {
    name: product.name.trim().slice(0, SCHEMA_LIMITS.PRODUCT_NAME_MAX),
    slug: slugify(product.slug || product.name).slice(0, SCHEMA_LIMITS.SLUG_MAX),
    description: product.description.trim().slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX) || 'Tech hardware listing.',
    specifications: (product.specifications || []).slice(0, SCHEMA_LIMITS.SPEC_MAX_ITEMS).map((s) => ({
      label: String(s.label || '').slice(0, 80),
      value: String(s.value || '').slice(0, 200),
    })),
    images: cleanImages,
    category: product.category.trim().slice(0, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
    subcategory: (product.subcategory || '').trim().slice(0, 100),
    regularPrice: regular,
    discountedPrice: discounted,
    discountPercentage: calcDiscount,
    merchantName: product.merchantName.trim().slice(0, SCHEMA_LIMITS.MERCHANT_MAX),
    affiliatePlatform: product.affiliatePlatform,
    affiliateUrl: sanitizeHttpsUrl(product.affiliateUrl),
    originalUrl: sanitizeUrl(product.originalUrl, true),
    ...(product.rating !== undefined ? { rating: Math.min(5, Math.max(0, Number(product.rating) || 0)) } : {}),
    ...(product.reviewCount !== undefined ? { reviewCount: Math.max(0, Math.round(Number(product.reviewCount) || 0)) } : {}),
    availability: product.availability,
    featured: Boolean(product.featured),
    trending: Boolean(product.trending),
    isDeal: Boolean(product.isDeal),
    ...(product.dealExpiresAt ? { dealExpiresAt: product.dealExpiresAt.slice(0, 40) } : {}),
    published: Boolean(product.published),
    ...(product.publishAt ? { publishAt: product.publishAt.slice(0, 40) } : {}),
    clickCount: Math.max(0, Math.round(Number(product.clickCount) || 0)),
    seoTitle: (product.seoTitle || '').trim().slice(0, SCHEMA_LIMITS.SEO_TITLE_MAX),
    seoDescription: (product.seoDescription || '').trim().slice(0, SCHEMA_LIMITS.SEO_DESC_MAX),
    seoKeywords: (product.seoKeywords || '').trim().slice(0, SCHEMA_LIMITS.SEO_KEYWORDS_MAX),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'products', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      await logAdminAction('CREATE_PRODUCT', 'product', `Created product "${payload.name}"`, id);
    } else {
      const existingSnap = await getDoc(doc(db, 'products', id));
      if (!existingSnap.exists()) {
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'products', id), payload);
      }
      await logAdminAction('UPDATE_PRODUCT', 'product', `Updated product "${payload.name}"`, id);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeProduct(productId: string, productName: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
    await logAdminAction('DELETE_PRODUCT', 'product', `Deleted product "${productName}"`, productId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Category CRUD ---

export async function saveCategory(
  category: Omit<Category, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !category.id;
  const id = category.id || makeSafeId('cat', slugify(category.name));
  const path = `categories/${id}`;
  const payload = {
    name: category.name.trim().slice(0, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
    slug: slugify(category.slug || category.name).slice(0, 100),
    description: (category.description || '').trim().slice(0, SCHEMA_LIMITS.CATEGORY_DESC_MAX),
    imageUrl: sanitizeUrl(category.imageUrl, true),
    iconName: (category.iconName || 'Package').slice(0, 50),
    order: Math.max(0, Math.round(Number(category.order) || 0)),
    active: Boolean(category.active),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(doc(db, 'categories', id));
    if (isNew || !existingSnap.exists()) {
      await setDoc(doc(db, 'categories', id), { ...payload, createdAt: serverTimestamp() });
      await logAdminAction('CREATE_CATEGORY', 'category', `Created category "${payload.name}"`, id);
    } else {
      await updateDoc(doc(db, 'categories', id), payload);
      await logAdminAction('UPDATE_CATEGORY', 'category', `Updated category "${payload.name}"`, id);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeCategory(categoryId: string, name: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
    await logAdminAction('DELETE_CATEGORY', 'category', `Deleted category "${name}"`, categoryId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

// --- Article CRUD ---

export async function saveArticle(
  article: Omit<Article, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !article.id;
  const id = article.id || makeSafeId('art', slugify(article.title));
  const path = `articles/${id}`;
  const payload = {
    title: article.title.trim().slice(0, SCHEMA_LIMITS.ARTICLE_TITLE_MAX),
    slug: slugify(article.slug || article.title).slice(0, SCHEMA_LIMITS.SLUG_MAX),
    excerpt: article.excerpt.trim().slice(0, SCHEMA_LIMITS.ARTICLE_EXCERPT_MAX),
    content: article.content.trim().slice(0, SCHEMA_LIMITS.ARTICLE_CONTENT_MAX),
    type: article.type,
    category: (article.category || '').trim().slice(0, 100),
    coverImage: sanitizeUrl(article.coverImage, true),
    authorName: (article.authorName || 'PisoWiFiHub Editorial').trim().slice(0, 100),
    relatedProductIds: (article.relatedProductIds || []).slice(0, 20),
    published: Boolean(article.published),
    seoTitle: (article.seoTitle || '').trim().slice(0, SCHEMA_LIMITS.SEO_TITLE_MAX),
    seoDescription: (article.seoDescription || '').trim().slice(0, SCHEMA_LIMITS.SEO_DESC_MAX),
    seoKeywords: (article.seoKeywords || '').trim().slice(0, SCHEMA_LIMITS.SEO_KEYWORDS_MAX),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(doc(db, 'articles', id));
    if (isNew || !existingSnap.exists()) {
      await setDoc(doc(db, 'articles', id), { ...payload, createdAt: serverTimestamp() });
      await logAdminAction('CREATE_ARTICLE', 'article', `Published/created article "${payload.title}"`, id);
    } else {
      await updateDoc(doc(db, 'articles', id), payload);
      await logAdminAction('UPDATE_ARTICLE', 'article', `Updated article "${payload.title}"`, id);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeArticle(articleId: string, title: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'articles', articleId));
    await logAdminAction('DELETE_ARTICLE', 'article', `Deleted article "${title}"`, articleId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `articles/${articleId}`);
  }
}

// --- Homepage Sections, Banners, Nav, SiteSettings, Platforms, Reviews ---

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const path = 'siteSettings/main';
  try {
    await setDoc(doc(db, 'siteSettings', 'main'), {
      siteName: settings.siteName.trim().slice(0, 100),
      tagline: settings.tagline.trim().slice(0, 200),
      logoUrl: sanitizeUrl(settings.logoUrl, true),
      faviconUrl: sanitizeUrl(settings.faviconUrl, true),
      contactEmail: settings.contactEmail.trim().slice(0, 120),
      currencySymbol: settings.currencySymbol.trim().slice(0, 10),
      currencyCode: settings.currencyCode.trim().slice(0, 10),
      heroTitle: settings.heroTitle.trim().slice(0, 200),
      heroSubtitle: settings.heroSubtitle.trim().slice(0, 400),
      heroImageUrl: sanitizeUrl(settings.heroImageUrl, true),
      heroButtonText: settings.heroButtonText.trim().slice(0, 60),
      heroButtonUrl: settings.heroButtonUrl.trim().slice(0, 200),
      affiliateDisclosure: settings.affiliateDisclosure.trim().slice(0, 2000),
      seoDefaultTitle: (settings.seoDefaultTitle || '').trim().slice(0, 160),
      seoDefaultDescription: (settings.seoDefaultDescription || '').trim().slice(0, 320),
      footerContent: (settings.footerContent || '').trim().slice(0, 1000),
      facebookUrl: sanitizeUrl(settings.facebookUrl, true),
      youtubeUrl: sanitizeUrl(settings.youtubeUrl, true),
      tiktokUrl: sanitizeUrl(settings.tiktokUrl, true),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('UPDATE_SETTINGS', 'siteSettings', 'Updated global website settings', 'main');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveHomepageSection(section: HomepageSection): Promise<void> {
  const id = section.id || makeSafeId('sec', slugify(section.key));
  try {
    await setDoc(doc(db, 'homepageSections', id), {
      key: section.key.trim().slice(0, 80),
      title: section.title.trim().slice(0, 160),
      description: (section.description || '').trim().slice(0, 400),
      order: Math.max(0, Math.round(section.order)),
      visible: Boolean(section.visible),
      ...(section.filterCategory ? { filterCategory: section.filterCategory.slice(0, 100) } : {}),
      ...(section.maxItems ? { maxItems: Math.min(24, Math.max(1, Math.round(section.maxItems))) } : {}),
      ...(section.featuredProductIds?.length ? { featuredProductIds: section.featuredProductIds.slice(0, 20) } : {}),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('UPDATE_HOMEPAGE_SECTION', 'homepageSection', `Updated section "${section.title}"`, id);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `homepageSections/${id}`);
  }
}

export async function saveBanner(banner: Omit<Banner, 'id'> & { id?: string }): Promise<string> {
  const id = banner.id || makeSafeId('ban');
  try {
    await setDoc(doc(db, 'banners', id), {
      title: banner.title.trim().slice(0, 160),
      subtitle: (banner.subtitle || '').trim().slice(0, 300),
      imageUrl: sanitizeUrl(banner.imageUrl, true),
      ctaText: (banner.ctaText || '').trim().slice(0, 60),
      ctaUrl: (banner.ctaUrl || '').trim().slice(0, 300),
      placement: banner.placement,
      active: Boolean(banner.active),
      order: Math.max(0, Math.round(banner.order)),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('SAVE_BANNER', 'banner', `Saved promotional banner "${banner.title}"`, id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `banners/${id}`);
  }
}

export async function removeBanner(bannerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
    await logAdminAction('DELETE_BANNER', 'banner', 'Deleted promotional banner', bannerId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
  }
}

export async function saveNavItem(item: Omit<NavItem, 'id'> & { id?: string }): Promise<string> {
  const id = item.id || makeSafeId('nav', slugify(item.label));
  try {
    await setDoc(doc(db, 'navItems', id), {
      label: item.label.trim().slice(0, 50),
      path: item.path.trim().slice(0, 200),
      order: Math.max(0, Math.round(item.order)),
      visible: Boolean(item.visible),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('SAVE_NAV_ITEM', 'navItem', `Updated nav item "${item.label}"`, id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `navItems/${id}`);
  }
}

export async function removeNavItem(navId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'navItems', navId));
    await logAdminAction('DELETE_NAV_ITEM', 'navItem', 'Removed navigation menu item', navId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `navItems/${navId}`);
  }
}

export async function saveAffiliatePlatform(
  platform: Omit<AffiliatePlatform, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = platform.id || makeSafeId('plat', slugify(platform.name));
  const domains = platform.approvedDomains
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 25);
  if (domains.length === 0) {
    throw new Error('At least one approved domain is required.');
  }

  try {
    const existingSnap = await getDoc(doc(db, 'affiliatePlatforms', id));
    const payload = {
      name: platform.name.trim().slice(0, 80),
      slug: slugify(platform.slug || platform.name).slice(0, 80),
      approvedDomains: domains,
      defaultMerchant: (platform.defaultMerchant || '').trim().slice(0, 120),
      disclosureNote: (platform.disclosureNote || '').trim().slice(0, 400),
      active: Boolean(platform.active),
      clickCount: Math.max(0, Math.round(platform.clickCount || 0)),
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      await setDoc(doc(db, 'affiliatePlatforms', id), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, 'affiliatePlatforms', id), payload);
    }
    await logAdminAction('SAVE_PLATFORM', 'affiliatePlatform', `Updated platform "${payload.name}"`, id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `affiliatePlatforms/${id}`);
  }
}

export async function saveReview(
  review: Omit<ProductReview, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = review.id || makeSafeId('rev');
  try {
    const existingSnap = await getDoc(doc(db, 'reviews', id));
    const payload = {
      productId: review.productId.trim().slice(0, 128),
      productName: review.productName.trim().slice(0, 180),
      reviewerName: review.reviewerName.trim().slice(0, 100),
      rating: Math.min(5, Math.max(1, Number(review.rating) || 5)),
      pros: (review.pros || '').trim().slice(0, 800),
      cons: (review.cons || '').trim().slice(0, 800),
      verdict: review.verdict.trim().slice(0, 2000),
      published: Boolean(review.published),
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      await setDoc(doc(db, 'reviews', id), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, 'reviews', id), payload);
    }
    await logAdminAction('SAVE_REVIEW', 'review', `Saved review for "${payload.productName}"`, id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${id}`);
  }
}

export async function removeReview(reviewId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
    await logAdminAction('DELETE_REVIEW', 'review', 'Deleted product review', reviewId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

// --- User, Admin & Public Forms ---

export async function ensureUserProfile(uid: string, email: string, displayName?: string): Promise<void> {
  const refDoc = doc(db, 'users', uid);
  try {
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await setDoc(refDoc, {
        uid,
        email: email.slice(0, 160),
        displayName: (displayName || email.split('@')[0] || 'Member').slice(0, 120),
        role: 'customer',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-fatal if user lacks profile permissions
  }
}

export async function saveAdminRole(uid: string, email: string, role: 'super_admin' | 'admin' | 'editor', active: boolean): Promise<void> {
  const cleanUid = uid.trim();
  if (!SCHEMA_LIMITS.ID_PATTERN.test(cleanUid)) {
    throw new Error('Invalid User UID format.');
  }
  try {
    const adminRef = doc(db, 'admins', cleanUid);
    const snap = await getDoc(adminRef);
    const payload = {
      uid: cleanUid,
      email: email.trim().slice(0, 160),
      role,
      active,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(adminRef, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(adminRef, payload);
    }
    await logAdminAction('ASSIGN_ADMIN_ROLE', 'admin', `Set role ${role} (active=${active}) for ${email}`, cleanUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${cleanUid}`);
  }
}

export async function updateUserAccountStatus(uid: string, status: 'active' | 'suspended', role: 'customer' | 'editor' | 'admin'): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      status,
      role,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('UPDATE_USER_ACCOUNT', 'user', `Updated user ${uid} status=${status}, role=${role}`, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function subscribeNewsletter(email: string, source = 'homepage'): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 160);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const subId = makeSafeId('sub');
  try {
    await setDoc(doc(db, 'newsletterSubscribers', subId), {
      email: cleanEmail,
      source: source.slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletterSubscribers/${subId}`);
  }
}

export async function submitContactMessage(
  name: string,
  email: string,
  subject: string,
  message: string
): Promise<void> {
  const msgId = makeSafeId('msg');
  try {
    await setDoc(doc(db, 'contactMessages', msgId), {
      name: name.trim().slice(0, 120),
      email: email.trim().toLowerCase().slice(0, 160),
      subject: subject.trim().slice(0, 180),
      message: message.trim().slice(0, 3000),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contactMessages/${msgId}`);
  }
}

export async function markContactMessageReviewed(messageId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'contactMessages', messageId), { status: 'reviewed' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contactMessages/${messageId}`);
  }
}

// Client-side click recorder fallback when navigating via SPA /go/:productId
export async function recordAffiliateClickClient(
  product: Product,
  sourcePage: string,
  platformDocId?: string
): Promise<void> {
  if (!product.fromFirestore) return;
  const clickId = makeSafeId('clk');
  const validPlatform: AffiliatePlatformName = ['Shopee', 'Lazada', 'Amazon', 'Other'].includes(product.affiliatePlatform)
    ? product.affiliatePlatform
    : 'Other';
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'clicks', clickId), {
      productId: product.id,
      productName: product.name.slice(0, 180),
      category: product.category.slice(0, 100),
      platform: validPlatform,
      merchantName: product.merchantName.slice(0, 120),
      referrer: typeof document !== 'undefined' ? document.referrer.slice(0, 500) : '',
      sourcePage: sourcePage.slice(0, 300),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'products', product.id), {
      clickCount: increment(1),
    });
    if (platformDocId) {
      batch.update(doc(db, 'affiliatePlatforms', platformDocId), {
        clickCount: increment(1),
      });
    }
    await batch.commit();
  } catch {
    // Do not block affiliate outbound navigation if analytics write is throttled
  }
}

export async function ensureRootAdminRecord(uid: string, email: string): Promise<void> {
  try {
    const adminRef = doc(db, 'admins', uid);
    const snap = await getDoc(adminRef);
    if (!snap.exists()) {
      await setDoc(adminRef, {
        uid,
        email: email.slice(0, 160),
        role: 'super_admin',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-fatal if already bootstrapped via email check
  }
}

export async function fetchLinkMetadata(url: string): Promise<LinkMetadataPreview> {
  return extractAffiliateLinkMetadata(url);
}

