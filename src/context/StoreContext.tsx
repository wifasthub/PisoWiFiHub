import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onIdTokenChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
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
import { auth, db, isRootAdminEmail, testConnection } from '../lib/firebase';
import {
  ensureRootAdminRecord,
  ensureUserProfile,
  fetchPublicStoreData,
  seedCatalogToFirestore,
} from '../lib/firestoreService';
import type {
  AdminRecord,
  AffiliatePlatform,
  Article,
  Banner,
  Category,
  HomepageSection,
  NavItem,
  Product,
  ProductReview,
  SiteSettings,
} from '../types/models';

interface StoreContextValue {
  authUser: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminRecord: AdminRecord | null;
  isSeededInFirestore: boolean;
  siteSettings: SiteSettings;
  categories: Category[];
  products: Product[];
  articles: Article[];
  homepageSections: HomepageSection[];
  banners: Banner[];
  navItems: NavItem[];
  affiliatePlatforms: AffiliatePlatform[];
  reviews: ProductReview[];
  loading: boolean;
  error: string | null;
  refreshStore: () => Promise<void>;
  seedInitialCatalog: () => Promise<void>;
  recheckAuth: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRecord, setAdminRecord] = useState<AdminRecord | null>(null);

  const [isSeededInFirestore, setIsSeededInFirestore] = useState(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [articles, setArticles] = useState<Article[]>(DEFAULT_ARTICLES);
  const [homepageSections, setHomepageSections] = useState<HomepageSection[]>(DEFAULT_HOMEPAGE_SECTIONS);
  const [banners, setBanners] = useState<Banner[]>(DEFAULT_BANNERS);
  const [navItems, setNavItems] = useState<NavItem[]>(DEFAULT_NAV_ITEMS);
  const [affiliatePlatforms, setAffiliatePlatforms] = useState<AffiliatePlatform[]>(DEFAULT_AFFILIATE_PLATFORMS);
  const [reviews, setReviews] = useState<ProductReview[]>(DEFAULT_REVIEWS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const evaluateAuthUser = useCallback(async (user: User | null) => {
    setAuthUser(user);
    if (!user) {
      setIsAdmin(false);
      setAdminRecord(null);
      setAuthReady(true);
      return;
    }

    if (user.email) {
      ensureUserProfile(user.uid, user.email, user.displayName || undefined);
    }

    const rootAdmin = Boolean(user.emailVerified && isRootAdminEmail(user.email));
    if (rootAdmin) {
      if (user.email) {
        ensureRootAdminRecord(user.uid, user.email);
      }
      setIsAdmin(true);
      setAdminRecord({
        uid: user.uid,
        email: user.email || '',
        role: 'super_admin',
        active: true,
      });
      setAuthReady(true);
      return;
    }

    try {
      const snap = await getDoc(doc(db, 'admins', user.uid));
      if (snap.exists() && snap.data().active === true && user.emailVerified) {
        setIsAdmin(true);
        setAdminRecord({
          uid: snap.id,
          email: String(snap.data().email || user.email || ''),
          role: snap.data().role || 'admin',
          active: true,
        });
      } else {
        setIsAdmin(false);
        setAdminRecord(null);
      }
    } catch {
      setIsAdmin(false);
      setAdminRecord(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  const recheckAuth = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    await evaluateAuthUser(auth.currentUser);
  }, [evaluateAuthUser]);

  const refreshStore = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicStoreData();
      setIsSeededInFirestore(data.isSeededInFirestore);
      setSiteSettings(data.siteSettings);
      setCategories(data.categories);
      setProducts(data.products);
      setArticles(data.articles);
      setHomepageSections(data.homepageSections);
      setBanners(data.banners);
      setNavItems(data.navItems);
      setAffiliatePlatforms(data.affiliatePlatforms);
      setReviews(data.reviews);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load storefront catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  const seedInitialCatalog = useCallback(async () => {
    await seedCatalogToFirestore();
    await refreshStore();
  }, [refreshStore]);

  useEffect(() => {
    testConnection();
    refreshStore();
  }, [refreshStore]);

  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, (user) => {
      evaluateAuthUser(user);
    });

    return unsubscribe;
  }, [evaluateAuthUser]);

  return (
    <StoreContext.Provider
      value={{
        authUser,
        authReady,
        isAdmin,
        adminRecord,
        isSeededInFirestore,
        siteSettings,
        categories,
        products,
        articles,
        homepageSections,
        banners,
        navItems,
        affiliatePlatforms,
        reviews,
        loading,
        error,
        refreshStore,
        seedInitialCatalog,
        recheckAuth,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside a StoreProvider.');
  }
  return ctx;
}
