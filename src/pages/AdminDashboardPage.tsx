import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  FileText,
  FolderTree,
  Home,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Navigation,
  Package,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AdminArticleModal } from '../components/admin/AdminArticleModal';
import {
  AffiliateManagerPanel,
  AnalyticsPanel,
  CategoryManagerPanel,
  HomepageEditorPanel,
  NavigationManagerPanel,
  SettingsPanel,
  UsersAndInboxPanel,
} from '../components/admin/AdminEditors';
import { AdminProductModal } from '../components/admin/AdminProductModal';
import {
  getVisitorPresenceState,
  RealtimeVisitorsPanel,
} from '../components/admin/RealtimeVisitorsPanel';
import { Logo } from '../components/Logo';
import { formatPhp } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { resolveAssetSrc } from '../lib/assetResolver';
import { auth, googleProvider, ROOT_ADMIN_EMAIL } from '../lib/firebase';
import {
  fetchAllAdminData,
  removeArticle,
  removeProduct,
  removeReview,
  saveProduct,
  saveReview,
  slugify,
} from '../lib/firestoreService';
import {
  subscribeToRealtimeClicks,
  subscribeToRealtimeVisitors,
} from '../lib/visitorTracker';
import type {
  AdminLog,
  AdminRecord,
  AffiliatePlatform,
  Article,
  Banner,
  Category,
  ClickEvent,
  ContactMessage,
  HomepageSection,
  NavItem,
  Product,
  ProductReview,
  UserProfile,
  VisitorSession,
} from '../types/models';

type AdminTab =
  | 'overview'
  | 'visitors'
  | 'products'
  | 'categories'
  | 'deals'
  | 'articles'
  | 'homepage'
  | 'navigation'
  | 'affiliate'
  | 'analytics'
  | 'users'
  | 'settings';

export function AdminDashboardPage() {
  const {
    authUser,
    authReady,
    isAdmin,
    adminRecord,
    isSeededInFirestore,
    siteSettings,
    refreshStore,
    seedInitialCatalog,
    recheckAuth,
  } = useStore();

  // Auth form state
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [showConsoleGuide, setShowConsoleGuide] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [adminArticles, setAdminArticles] = useState<Article[]>([]);
  const [adminSections, setAdminSections] = useState<HomepageSection[]>([]);
  const [adminBanners, setAdminBanners] = useState<Banner[]>([]);
  const [adminNavItems, setAdminNavItems] = useState<NavItem[]>([]);
  const [adminPlatforms, setAdminPlatforms] = useState<AffiliatePlatform[]>([]);
  const [adminClicks, setAdminClicks] = useState<ClickEvent[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLog[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminsList, setAdminsList] = useState<AdminRecord[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [subscribers, setSubscribers] = useState<
    Array<{ id: string; email: string; source: string; createdAt?: string }>
  >([]);
  const [adminReviews, setAdminReviews] = useState<ProductReview[]>([]);
  const [visitorSessions, setVisitorSessions] = useState<VisitorSession[]>([]);
  const [liveClicks, setLiveClicks] = useState<ClickEvent[]>([]);
  const [visitorStreamError, setVisitorStreamError] = useState<string | null>(null);
  const [visitorClockNow, setVisitorClockNow] = useState(() => Date.now());

  // Product table controls
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState('all');
  const [prodPlatFilter, setProdPlatFilter] = useState('all');
  const [prodSort, setProdSort] = useState<'date' | 'price' | 'category' | 'platform'>('date');
  const [prodPage, setProdPage] = useState(1);

  // Modals & inline delete confirmations
  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [editingArticle, setEditingArticle] = useState<Article | null | undefined>(undefined);
  const [confirmProdDeleteId, setConfirmProdDeleteId] = useState<string | null>(null);
  const [confirmArtDeleteId, setConfirmArtDeleteId] = useState<string | null>(null);

  // Quick review form
  const [revProdId, setRevProdId] = useState('');
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState('5');
  const [revPros, setRevPros] = useState('');
  const [revCons, setRevCons] = useState('');
  const [revVerdict, setRevVerdict] = useState('');

  const showSuccess = useCallback((text: string) => {
    setToast({ type: 'success', text });
  }, []);

  const showError = useCallback((text: string) => {
    setToast({ type: 'error', text });
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const data = await fetchAllAdminData();
      setAdminProducts(data.products);
      setAdminCategories(data.categories);
      setAdminArticles(data.articles);
      setAdminSections(data.homepageSections);
      setAdminBanners(data.banners);
      setAdminNavItems(data.navItems);
      setAdminPlatforms(data.affiliatePlatforms);
      setAdminClicks(data.clicks);
      setAdminLogs(data.adminLogs);
      setAdminUsers(data.users);
      setAdminsList(data.admins);
      setContactMessages(data.contactMessages);
      setSubscribers(data.subscribers);
      setAdminReviews(data.reviews);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin, showError]);

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAdminData();
    }
  }, [authReady, isAdmin, loadAdminData]);

  // Realtime Storefront Visitors & Outbound Clicks listeners (Admin Only)
  useEffect(() => {
    if (!authReady || !isAdmin) return;
    setVisitorStreamError(null);

    const unsubVisitors = subscribeToRealtimeVisitors(
      (sessions) => {
        setVisitorSessions(sessions);
        setVisitorStreamError(null);
      },
      (errMsg) => setVisitorStreamError(errMsg)
    );

    const unsubClicks = subscribeToRealtimeClicks((clicks) => {
      setLiveClicks(clicks);
    });

    const clockInterval = window.setInterval(() => {
      setVisitorClockNow(Date.now());
    }, 10000);

    return () => {
      unsubVisitors();
      unsubClicks();
      window.clearInterval(clockInterval);
    };
  }, [authReady, isAdmin]);

  const reloadAll = useCallback(async () => {
    await Promise.all([loadAdminData(), refreshStore()]);
  }, [loadAdminData, refreshStore]);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      if (err instanceof Error && err.message) {
        setAuthError(err.message);
      }
    });
  }, []);

  const handleGoogleSignIn = async (useRedirect = false) => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthNotice(null);
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    try {
      if (useRedirect && !inIframe) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request') {
        if (!inIframe) {
          try {
            await signInWithRedirect(auth, googleProvider);
            return;
          } catch (redirErr) {
            setAuthError(redirErr instanceof Error ? redirErr.message : 'Redirect sign-in failed.');
          }
        } else {
          setAuthError(
            'Popup sign-in was blocked by your browser. Please allow popups for this site, open the app in a new tab, or sign in with Email & Password below.'
          );
        }
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domain "${window.location.hostname}" is not authorized in Firebase Auth. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (cred.user && !cred.user.emailVerified) {
          await sendEmailVerification(cred.user);
          setAuthNotice(
            `Account created for ${email.trim()}. A verification email has been sent — verify your inbox, then click Refresh Status.`
          );
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (msg.includes('operation-not-allowed') || code === 'auth/operation-not-allowed') {
        setShowConsoleGuide(true);
        setAuthError(
          'Email/Password sign-in is not enabled yet in Firebase Console. Sign in with Google above or enable Email/Password following the steps below.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/user-not-found') {
        setAuthError('Invalid email or password. If this is your first time with Email/Password, switch to Create Account below or use Google Sign-In.');
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setAuthError('Enter your admin email address first to receive a password reset link.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setAuthNotice(`Password reset email sent to ${email.trim()}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!authUser) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await sendEmailVerification(authUser);
      setAuthNotice(`Verification email sent to ${authUser.email}. Check your inbox and spam folder, then click "I've Verified — Refresh".`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await recheckAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to refresh authentication status.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialCatalog();
      await loadAdminData();
      showSuccess('Default PisoWiFiHub PH catalog, 15 categories, sections, and settings published to Firestore.');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to seed Firestore.');
    } finally {
      setSeeding(false);
    }
  };

  // Filtered & sorted products for Products & Deals tabs
  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    let list = adminProducts;
    if (activeTab === 'deals') {
      list = list.filter((p) => p.isDeal || p.discountPercentage > 0);
    }
    if (q) {
      list = list.filter((p) =>
        `${p.name} ${p.merchantName} ${p.category}`.toLowerCase().includes(q)
      );
    }
    if (prodCatFilter !== 'all') {
      list = list.filter((p) => p.category === prodCatFilter);
    }
    if (prodPlatFilter !== 'all') {
      list = list.filter((p) => p.affiliatePlatform === prodPlatFilter);
    }

    return [...list].sort((a, b) => {
      switch (prodSort) {
        case 'price':
          return a.discountedPrice - b.discountedPrice;
        case 'category':
          return a.category.localeCompare(b.category);
        case 'platform':
          return a.affiliatePlatform.localeCompare(b.affiliatePlatform);
        case 'date':
        default:
          return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      }
    });
  }, [adminProducts, activeTab, prodSearch, prodCatFilter, prodPlatFilter, prodSort]);

  const PROD_PAGE_SIZE = 10;
  const totalProdPages = Math.max(1, Math.ceil(filteredProducts.length / PROD_PAGE_SIZE));
  const paginatedProducts = filteredProducts.slice(
    (prodPage - 1) * PROD_PAGE_SIZE,
    prodPage * PROD_PAGE_SIZE
  );

  const liveActiveSessions = useMemo(
    () =>
      visitorSessions.filter((s) => {
        const state = getVisitorPresenceState(s, visitorClockNow);
        return state === 'active' || state === 'idle';
      }),
    [visitorSessions, visitorClockNow]
  );
  const liveActiveCount = liveActiveSessions.length;

  // Loading state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Unauthenticated Login View
  if (!authUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <SeoHead title={`Admin Login | ${siteSettings.siteName}`} description="Protected admin dashboard login." />
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="flex items-center justify-between">
            <Logo siteName={siteSettings.siteName} />
            <Link to="/" className="text-xs font-semibold text-blue-600 hover:underline">
              Storefront
            </Link>
          </div>

          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">Administrator Sign In</h1>
            <p className="text-xs text-slate-600 mt-1">
              Sign in with your authorized administrator account ({ROOT_ADMIN_EMAIL}).
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700">
              {authNotice}
            </div>
          )}

          <div className="space-y-2">
            <button
              type="button"
              disabled={authLoading}
              onClick={() => handleGoogleSignIn(false)}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              <span>Sign in with Google ({ROOT_ADMIN_EMAIL})</span>
            </button>
            {typeof window !== 'undefined' && window.self === window.top && (
              <div className="text-center">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleGoogleSignIn(true)}
                  className="text-[11px] font-medium text-slate-500 hover:text-blue-600 underline underline-offset-2"
                >
                  Popup blocked? Use full-page Google Sign-In redirect
                </button>
              </div>
            )}
          </div>

          <div className="relative text-center text-xs text-slate-400">
            <span className="bg-white px-2 relative z-10">or use email & password</span>
            <div className="border-t border-slate-200 absolute inset-x-0 top-1/2" />
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setAuthError(null);
              }}
              className={`py-1.5 rounded-md transition-colors ${
                authMode === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthError(null);
                if (!email) setEmail(ROOT_ADMIN_EMAIL);
              }}
              className={`py-1.5 rounded-md transition-colors ${
                authMode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={ROOT_ADMIN_EMAIL}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              {authMode === 'signin' ? (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  Forgot password?
                </button>
              ) : (
                <span className="text-[11px] text-slate-500">Min. 6 characters</span>
              )}
              <button
                type="submit"
                disabled={authLoading}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
              >
                {authLoading
                  ? authMode === 'signup'
                    ? 'Creating...'
                    : 'Signing in...'
                  : authMode === 'signup'
                    ? 'Create Account'
                    : 'Sign In'}
              </button>
            </div>
          </form>

          {showConsoleGuide && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-600 space-y-1.5">
              <p className="font-semibold text-slate-900">How to enable Email/Password login:</p>
              <ol className="list-decimal ml-4 space-y-1">
                <li>Open Firebase Console → Authentication → Sign-in method.</li>
                <li>Click <strong>Add new provider</strong> and enable <strong>Email/Password</strong>.</li>
                <li>Create your admin user in the Users tab or sign in directly using Google Sign-In above.</li>
              </ol>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Signed in but NOT authorized as admin
  if (!isAdmin) {
    const needsVerification = !authUser.emailVerified;
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <SeoHead title={`Access Restricted | ${siteSettings.siteName}`} description="Administrator permission required." />
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            {needsVerification ? 'Verify Email to Unlock Admin Dashboard' : 'Administrator Access Required'}
          </h1>
          <p className="text-sm text-slate-600">
            {needsVerification ? (
              <>
                Signed in as <strong>{authUser.email}</strong>, but your email address is not verified yet. Firebase security rules require email verification before editing products or settings.
              </>
            ) : (
              <>
                Signed in as <strong>{authUser.email}</strong>, which does not currently hold verified administrator permissions ({ROOT_ADMIN_EMAIL}).
              </>
            )}
          </p>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 text-left">
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 text-left">
              {authNotice}
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs font-mono text-slate-600 break-all">
            UID: {authUser.uid}
          </div>

          {needsVerification && (
            <div className="flex flex-col sm:flex-row justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={authLoading}
                onClick={handleResendVerification}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
              >
                Send Verification Email
              </button>
              <button
                type="button"
                disabled={authLoading}
                onClick={handleRefreshVerification}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
              >
                I've Verified — Refresh
              </button>
            </div>
          )}

          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/"
              className="px-4 py-2 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg"
            >
              Return to Store
            </Link>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
            >
              Sign Out & Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authorized Admin Dashboard
  const sidebarItems: Array<{ key: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'visitors', label: 'Live Visitors', icon: <Activity className="w-4 h-4" />, badge: liveActiveCount },
    { key: 'products', label: 'Products', icon: <Package className="w-4 h-4" /> },
    { key: 'categories', label: 'Categories', icon: <FolderTree className="w-4 h-4" /> },
    { key: 'deals', label: 'Deals', icon: <Tag className="w-4 h-4" /> },
    { key: 'articles', label: 'Articles & Guides', icon: <FileText className="w-4 h-4" /> },
    { key: 'homepage', label: 'Homepage Editor', icon: <Home className="w-4 h-4" /> },
    { key: 'navigation', label: 'Navigation', icon: <Navigation className="w-4 h-4" /> },
    { key: 'affiliate', label: 'Affiliate Manager', icon: <Link2 className="w-4 h-4" /> },
    { key: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'users', label: 'Users & Inbox', icon: <Users className="w-4 h-4" /> },
    { key: 'settings', label: 'Website Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const publishedCount = adminProducts.filter((p) => p.published).length;
  const draftCount = adminProducts.length - publishedCount;
  const totalClicks = adminProducts.reduce((acc, p) => acc + (p.clickCount || 0), 0);
  const mergedClicks = liveClicks.length > 0 ? liveClicks : adminClicks;
  const clicksToday = mergedClicks.filter(
    (c) => c.createdAt && Date.now() - new Date(c.createdAt).getTime() <= 24 * 60 * 60 * 1000
  ).length;

  const topClickedProducts = [...adminProducts]
    .sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0))
    .slice(0, 5);

  const popularPlatforms = [...adminPlatforms].sort((a, b) => b.clickCount - a.clickCount);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <SeoHead title={`Admin Dashboard | ${siteSettings.siteName}`} description="PisoWiFiHub PH content management dashboard." />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-slate-950 text-slate-300 flex-col shrink-0 border-r border-slate-800">
        <div className="h-16 px-5 flex items-center border-b border-slate-800 text-white font-display font-bold text-base">
          {siteSettings.siteName}
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {sidebarItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                activeTab === item.key
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-3">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {typeof item.badge === 'number' && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-mono-tabular rounded-md ${
                    item.badge > 0
                      ? activeTab === item.key
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-800">
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-900 rounded-lg"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-slate-950 text-slate-200 flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
              <span className="font-display font-bold text-sm text-white">Admin Menu</span>
              <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {sidebarItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.key);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-xs font-semibold rounded-lg ${
                    activeTab === item.key ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono-tabular rounded bg-slate-800 text-emerald-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
            <div className="p-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold text-slate-400"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
          <div className="flex-1 bg-slate-950/50" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 border border-slate-200 rounded-lg text-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-slate-500">
              <span>Admin</span>
              <span className="mx-1.5">/</span>
              <span className="font-semibold text-slate-900 capitalize">
                {sidebarItems.find((s) => s.key === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('visitors')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 rounded-lg whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-mono-tabular">{liveActiveCount}</span>
              <span className="hidden sm:inline">Live Visitors</span>
            </button>
            <span className="hidden sm:inline text-xs text-slate-500 truncate max-w-[200px]">
              {adminRecord?.email || authUser.email}
            </span>
            <Link
              to="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              <span>View Storefront</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-6 space-y-6 max-w-7xl w-full mx-auto">
          {/* Database Initialization Callout when Firestore is unseeded */}
          {!isSeededInFirestore && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display font-bold text-sm text-blue-950 flex items-center gap-2">
                  <Database className="w-4 h-4 text-blue-600" />
                  <span>Firestore Storefront Catalog Not Yet Initialized</span>
                </h2>
                <p className="text-xs text-blue-800">
                  Publish the 15 default Philippine tech categories, starter products, buying guides, homepage sections, and site settings into Firestore with one click so edits and /go/ tracking persist live.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeed}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                {seeding ? 'Publishing...' : 'Publish Default Catalog to Firestore'}
              </button>
            </div>
          )}

          {toast && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {toast.text}
              </span>
              <button type="button" onClick={() => setToast(null)} className="p-0.5">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loadingData && (
            <div className="text-xs text-slate-500">Syncing Firestore records...</div>
          )}

          {/* TAB: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Total Products</div>
                  <div className="font-mono-tabular text-2xl font-bold text-slate-900 mt-1">{adminProducts.length}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Published</div>
                  <div className="font-mono-tabular text-2xl font-bold text-emerald-700 mt-1">{publishedCount}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Drafts</div>
                  <div className="font-mono-tabular text-2xl font-bold text-amber-600 mt-1">{draftCount}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Categories</div>
                  <div className="font-mono-tabular text-2xl font-bold text-slate-900 mt-1">{adminCategories.length}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Total Clicks</div>
                  <div className="font-mono-tabular text-2xl font-bold text-blue-700 mt-1">{totalClicks}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Clicks Today</div>
                  <div className="font-mono-tabular text-2xl font-bold text-slate-900 mt-1">{clicksToday}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="font-display font-bold text-sm text-slate-900">Most Clicked Products</h3>
                  {topClickedProducts.length === 0 ? (
                    <p className="text-xs text-slate-500">No products in Firestore yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {topClickedProducts.map((p) => (
                        <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                          <span className="font-medium text-slate-800 truncate">{p.name}</span>
                          <span className="font-mono-tabular font-bold text-slate-900 shrink-0">{p.clickCount} clicks</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="font-display font-bold text-sm text-slate-900">Popular Affiliate Platforms</h3>
                  <div className="divide-y divide-slate-100 text-xs">
                    {popularPlatforms.map((pl) => (
                      <div key={pl.id} className="py-2.5 flex items-center justify-between">
                        <span className="font-semibold text-slate-800">{pl.name}</span>
                        <span className="font-mono-tabular text-slate-700">{pl.clickCount} outbound clicks</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Live Storefront Visitors ({liveActiveCount} active now)</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('visitors')}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Open Live Monitor →
                  </button>
                </div>
                {liveActiveSessions.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No active shoppers in the storefront right now. Open the storefront in another tab to see live page activity.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {liveActiveSessions.slice(0, 5).map((vis) => (
                      <div key={vis.id} className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900 truncate block">{vis.pageTitle}</span>
                          <span className="font-mono text-[11px] text-slate-500 truncate block">{vis.currentPath}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 text-slate-600">
                          <span>{vis.deviceType}</span>
                          <span className="font-mono-tabular font-semibold text-slate-900">{vis.pageViews} views</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="font-display font-bold text-sm text-slate-900">Recent Administrative Activity</h3>
                {adminLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">No admin changes recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {adminLogs.slice(0, 12).map((log) => (
                      <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-semibold text-blue-700 mr-2">{log.action}</span>
                          <span className="text-slate-800">{log.summary}</span>
                        </div>
                        <span className="text-slate-400 font-mono-tabular">
                          {log.actorEmail} · {log.createdAt ? new Date(log.createdAt).toLocaleString() : 'just now'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: REALTIME VISITORS */}
          {activeTab === 'visitors' && (
            <RealtimeVisitorsPanel
              sessions={visitorSessions}
              liveClicks={mergedClicks}
              streamError={visitorStreamError}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {/* TAB: PRODUCTS & DEALS */}
          {(activeTab === 'products' || activeTab === 'deals') && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="search"
                      value={prodSearch}
                      onChange={(e) => {
                        setProdSearch(e.target.value);
                        setProdPage(1);
                      }}
                      placeholder="Search product or merchant..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <select
                    value={prodCatFilter}
                    onChange={(e) => {
                      setProdCatFilter(e.target.value);
                      setProdPage(1);
                    }}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  >
                    <option value="all">All Categories</option>
                    {adminCategories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                  <select
                    value={prodPlatFilter}
                    onChange={(e) => {
                      setProdPlatFilter(e.target.value);
                      setProdPage(1);
                    }}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  >
                    <option value="all">All Platforms</option>
                    <option value="Shopee">Shopee</option>
                    <option value="Lazada">Lazada</option>
                    <option value="Amazon">Amazon</option>
                    <option value="Other">Other</option>
                  </select>
                  <select
                    value={prodSort}
                    onChange={(e) => setProdSort(e.target.value as 'date' | 'price' | 'category' | 'platform')}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  >
                    <option value="date">Sort: Updated</option>
                    <option value="price">Sort: Price</option>
                    <option value="category">Sort: Category</option>
                    <option value="platform">Sort: Platform</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Product</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Price</th>
                        <th className="py-3 px-4">Platform</th>
                        <th className="py-3 px-4">Clicks</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {paginatedProducts.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-500">
                            No products match your filter. Click "Add Product" or publish the default catalog above.
                          </td>
                        </tr>
                      ) : (
                        paginatedProducts.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={resolveAssetSrc(p.images[0])}
                                  alt=""
                                  className="w-10 h-10 rounded object-cover bg-slate-100 shrink-0"
                                  referrerPolicy="no-referrer"
                                />
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate max-w-[240px]">
                                    {p.name}
                                  </div>
                                  <div className="text-slate-500 truncate max-w-[240px]">
                                    {p.merchantName}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-600">{p.category}</td>
                            <td className="py-3 px-4 font-mono-tabular">
                              <div className="font-bold text-slate-900">{formatPhp(p.discountedPrice)}</div>
                              {p.discountPercentage > 0 && (
                                <div className="text-[11px] text-blue-700">-{p.discountPercentage}%</div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-700">{p.affiliatePlatform}</td>
                            <td className="py-3 px-4 font-mono-tabular text-slate-700">{p.clickCount}</td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={async () => {
                                  await saveProduct({ ...p, published: !p.published });
                                  await reloadAll();
                                  showSuccess(`${p.name} ${!p.published ? 'published' : 'unpublished'}.`);
                                }}
                                className={`px-2.5 py-1 rounded font-semibold ${
                                  p.published
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {p.published ? 'Published' : 'Draft'}
                              </button>
                            </td>
                            <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setEditingProduct(p)}
                                className="text-blue-600 font-semibold hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                title="Duplicate product"
                                onClick={async () => {
                                  await saveProduct({
                                    ...p,
                                    id: undefined,
                                    name: `${p.name} (Copy)`,
                                    slug: slugify(`${p.slug}-copy-${Date.now().toString().slice(-4)}`),
                                    published: false,
                                    clickCount: 0,
                                  });
                                  await reloadAll();
                                  showSuccess(`Duplicated "${p.name}".`);
                                }}
                                className="text-slate-600 hover:text-slate-900 inline-flex items-center"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              {confirmProdDeleteId === p.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await removeProduct(p.id, p.name);
                                      setConfirmProdDeleteId(null);
                                      await reloadAll();
                                      showSuccess(`Deleted "${p.name}".`);
                                    }}
                                    className="px-2 py-0.5 bg-red-600 text-white font-semibold rounded hover:bg-red-700"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmProdDeleteId(null)}
                                    className="text-slate-500 hover:text-slate-800"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  title="Delete product"
                                  onClick={() => setConfirmProdDeleteId(p.id)}
                                  className="text-red-600 hover:text-red-700 inline-flex items-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {totalProdPages > 1 && (
                  <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Page {prodPage} of {totalProdPages}
                    </span>
                    <div className="space-x-2">
                      <button
                        type="button"
                        disabled={prodPage <= 1}
                        onClick={() => setProdPage((p) => p - 1)}
                        className="px-3 py-1 border border-slate-200 rounded disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={prodPage >= totalProdPages}
                        onClick={() => setProdPage((p) => p + 1)}
                        className="px-3 py-1 border border-slate-200 rounded disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: CATEGORIES */}
          {activeTab === 'categories' && (
            <CategoryManagerPanel
              categories={adminCategories}
              onSuccess={async (msg) => {
                await reloadAll();
                showSuccess(msg);
              }}
              onError={showError}
            />
          )}

          {/* TAB: ARTICLES & REVIEWS */}
          {activeTab === 'articles' && (
            <div className="space-y-8">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900">
                      Buying Guides & Blog Articles
                    </h3>
                    <p className="text-xs text-slate-500">
                      Create SEO guides, compare gear, and attach affiliate product links.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingArticle(null)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Article</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-200">
                  {adminArticles.map((art) => (
                    <div key={art.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900">{art.title}</div>
                        <div className="text-xs text-slate-500">
                          <span className="capitalize">{art.type}</span> · {art.category || 'General'} ·{' '}
                          <span className={art.published ? 'text-emerald-700 font-semibold' : 'text-amber-600 font-semibold'}>
                            {art.published ? 'Published' : 'Draft'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setEditingArticle(art)}
                          className="text-blue-600 hover:underline"
                        >
                          Edit
                        </button>
                        {confirmArtDeleteId === art.id ? (
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await removeArticle(art.id, art.title);
                                setConfirmArtDeleteId(null);
                                await reloadAll();
                                showSuccess('Article deleted.');
                              }}
                              className="px-2 py-0.5 bg-red-600 text-white rounded hover:bg-red-700"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmArtDeleteId(null)}
                              className="text-slate-500 hover:text-slate-800 font-normal"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmArtDeleteId(art.id)}
                            className="text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Product Reviews Manager */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="font-display font-bold text-base text-slate-900">Product Reviews</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const prod = adminProducts.find((p) => p.id === revProdId);
                    if (!prod) {
                      showError('Select a product first.');
                      return;
                    }
                    await saveReview({
                      productId: prod.id,
                      productName: prod.name,
                      reviewerName: revName,
                      rating: Number(revRating),
                      pros: revPros,
                      cons: revCons,
                      verdict: revVerdict,
                      published: true,
                    });
                    setRevName('');
                    setRevPros('');
                    setRevCons('');
                    setRevVerdict('');
                    await reloadAll();
                    showSuccess('Product review published.');
                  }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200"
                >
                  <select
                    required
                    value={revProdId}
                    onChange={(e) => setRevProdId(e.target.value)}
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="">Select Product to Review...</option>
                    {adminProducts.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={revName}
                      onChange={(e) => setRevName(e.target.value)}
                      placeholder="Reviewer Name & Role"
                      className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="number"
                      min="1"
                      max="5"
                      step="0.1"
                      value={revRating}
                      onChange={(e) => setRevRating(e.target.value)}
                      className="w-20 px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <input
                    type="text"
                    value={revPros}
                    onChange={(e) => setRevPros(e.target.value)}
                    placeholder="Pros (optional)"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={revCons}
                    onChange={(e) => setRevCons(e.target.value)}
                    placeholder="Cons (optional)"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                  <textarea
                    required
                    rows={2}
                    value={revVerdict}
                    onChange={(e) => setRevVerdict(e.target.value)}
                    placeholder="Field review verdict..."
                    className="md:col-span-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                  <div className="md:col-span-2 text-right">
                    <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg">
                      Publish Review
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-slate-200 text-xs">
                  {adminReviews.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <span className="font-semibold text-slate-900">{r.productName}</span>
                        <span className="mx-2 text-slate-400">·</span>
                        <span>{r.reviewerName} ({r.rating}★)</span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await removeReview(r.id);
                          await reloadAll();
                          showSuccess('Review removed.');
                        }}
                        className="text-red-600 font-semibold hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: HOMEPAGE EDITOR */}
          {activeTab === 'homepage' && (
            <HomepageEditorPanel
              siteSettings={siteSettings}
              sections={adminSections}
              banners={adminBanners}
              products={adminProducts}
              onSuccess={async (msg) => {
                await reloadAll();
                showSuccess(msg);
              }}
              onError={showError}
            />
          )}

          {/* TAB: NAVIGATION */}
          {activeTab === 'navigation' && (
            <NavigationManagerPanel
              navItems={adminNavItems}
              onSuccess={async (msg) => {
                await reloadAll();
                showSuccess(msg);
              }}
              onError={showError}
            />
          )}

          {/* TAB: AFFILIATE MANAGER */}
          {activeTab === 'affiliate' && (
            <AffiliateManagerPanel
              platforms={adminPlatforms}
              products={adminProducts}
              categories={adminCategories}
              onSuccess={async (msg) => {
                await reloadAll();
                showSuccess(msg);
              }}
              onError={showError}
            />
          )}

          {/* TAB: ANALYTICS */}
          {activeTab === 'analytics' && (
            <AnalyticsPanel products={adminProducts} clicks={mergedClicks} />
          )}

          {/* TAB: USERS & INBOX */}
          {activeTab === 'users' && (
            <UsersAndInboxPanel
              users={adminUsers}
              admins={adminsList}
              messages={contactMessages}
              subscribers={subscribers}
              onSuccess={async (msg) => {
                await reloadAll();
                showSuccess(msg);
              }}
              onError={showError}
            />
          )}

          {/* TAB: WEBSITE SETTINGS */}
          {activeTab === 'settings' && (
            <SettingsPanel
              siteSettings={siteSettings}
              onSuccess={async (msg) => {
                await reloadAll();
                showSuccess(msg);
              }}
              onError={showError}
            />
          )}
        </main>
      </div>

      {/* Product Modal */}
      {editingProduct !== undefined && (
        <AdminProductModal
          product={editingProduct}
          categories={adminCategories}
          onClose={() => setEditingProduct(undefined)}
          onSaved={async (msg) => {
            setEditingProduct(undefined);
            await reloadAll();
            showSuccess(msg);
          }}
        />
      )}

      {/* Article Modal */}
      {editingArticle !== undefined && (
        <AdminArticleModal
          article={editingArticle}
          categories={adminCategories}
          products={adminProducts}
          onClose={() => setEditingArticle(undefined)}
          onSaved={async (msg) => {
            setEditingArticle(undefined);
            await reloadAll();
            showSuccess(msg);
          }}
        />
      )}
    </div>
  );
}
