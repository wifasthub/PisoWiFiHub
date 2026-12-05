import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Mail, Search } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { ProductCard } from '../components/ProductCard';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { GENERATED_IMAGES } from '../data/seedDefaults';
import { useStore } from '../context/StoreContext';
import { resolveAssetSrc } from '../lib/assetResolver';
import { subscribeNewsletter } from '../lib/firestoreService';
import type { HomepageSection, Product } from '../types/models';

const BUDGET_SHORTCUTS = [
  { label: 'Under ₱100', max: 100 },
  { label: 'Under ₱300', max: 300 },
  { label: 'Under ₱500', max: 500 },
  { label: 'Under ₱1,000', max: 1000 },
  { label: 'Under ₱2,000', max: 2000 },
];

export function HomePage() {
  const { siteSettings, categories, products, articles, homepageSections, banners } = useStore();
  const [heroSearch, setHeroSearch] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const navigate = useNavigate();

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);
  const publishedGuides = useMemo(
    () => articles.filter((a) => a.published),
    [articles]
  );
  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.order - b.order),
    [categories]
  );
  const orderedSections = useMemo(
    () => homepageSections.filter((s) => s.visible).sort((a, b) => a.order - b.order),
    [homepageSections]
  );
  const midBanner = banners.find((b) => b.placement === 'mid' && b.active);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterStatus('submitting');
    setNewsletterMsg('');
    try {
      await subscribeNewsletter(newsletterEmail, 'homepage');
      setNewsletterStatus('success');
      setNewsletterMsg('Subscribed! You will receive weekly Philippine tech deal alerts.');
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterStatus('error');
      setNewsletterMsg(err instanceof Error ? err.message : 'Unable to subscribe right now.');
    }
  };

  const getProductsForSection = (section: HomepageSection): Product[] => {
    const limitCount = section.maxItems || 4;
    if (section.featuredProductIds && section.featuredProductIds.length > 0) {
      const selected = publishedProducts.filter((p) => section.featuredProductIds!.includes(p.id));
      if (selected.length > 0) return selected.slice(0, limitCount);
    }

    switch (section.key) {
      case 'deals':
        return [...publishedProducts]
          .filter((p) => p.isDeal || p.discountPercentage > 0)
          .sort((a, b) => b.discountPercentage - a.discountPercentage)
          .slice(0, limitCount);
      case 'popular':
        return [...publishedProducts]
          .sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0))
          .slice(0, limitCount);
      case 'under_500':
        return publishedProducts
          .filter((p) => p.discountedPrice <= 500)
          .sort((a, b) => a.discountedPrice - b.discountedPrice)
          .slice(0, limitCount);
      default:
        if (section.filterCategory) {
          return publishedProducts
            .filter((p) => p.category.toLowerCase() === section.filterCategory!.toLowerCase())
            .slice(0, limitCount);
        }
        return publishedProducts.slice(0, limitCount);
    }
  };

  const getSectionViewAllLink = (section: HomepageSection): string => {
    if (section.key === 'deals') return '/deals';
    if (section.key === 'popular') return '/trending';
    if (section.key === 'under_500') return '/products?maxPrice=500';
    if (section.key === 'guides') return '/guides';
    if (section.filterCategory) return `/products?category=${encodeURIComponent(section.filterCategory)}`;
    return '/products';
  };

  return (
    <PublicLayout>
      <SeoHead
        title={siteSettings.seoDefaultTitle || `${siteSettings.siteName} – ${siteSettings.tagline}`}
        description={
          siteSettings.seoDefaultDescription ||
          'Discover budget-friendly routers, Piso WiFi equipment, electronics, and vending components in the Philippines.'
        }
        ogImage={siteSettings.heroImageUrl || GENERATED_IMAGES.heroShowcase}
      />

      {/* Hero Section */}
      <section className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <p className="text-xs font-semibold tracking-wider uppercase text-blue-400">
                {siteSettings.tagline} · Philippines (PHP ₱)
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.12] max-w-2xl">
                {siteSettings.heroTitle}
              </h1>
              <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
                {siteSettings.heroSubtitle}
              </p>

              <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-3 max-w-xl pt-1">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  <input
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Search Piso WiFi kit, MikroTik, ESP32, coin slot..."
                    className="w-full pl-10 pr-4 py-3 text-sm text-slate-900 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <Link
                  to={siteSettings.heroButtonUrl || '/deals'}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{siteSettings.heroButtonText || 'Explore Deals'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </form>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <span className="text-xs text-slate-400 mr-1">Budget finds:</span>
                {BUDGET_SHORTCUTS.map((b) => (
                  <Link
                    key={b.max}
                    to={`/products?maxPrice=${b.max}`}
                    className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
                  >
                    {b.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[240px] rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
                <img
                  src={resolveAssetSrc(siteSettings.heroImageUrl, GENERATED_IMAGES.heroShowcase)}
                  alt="Piso WiFi hardware, MikroTik router, ESP32 board, and coin acceptor setup"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Configurable Sections */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 divide-y divide-slate-200">
        {orderedSections.map((section, idx) => {
          if (section.key === 'categories') {
            const catList = activeCategories.slice(0, section.maxItems || 8);
            return (
              <section key={section.id} className="py-12">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900">{section.title}</h2>
                    {section.description && (
                      <p className="text-sm text-slate-600 mt-1">{section.description}</p>
                    )}
                  </div>
                  <Link
                    to="/categories"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                  >
                    <span>All {activeCategories.length} Categories</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                  {catList.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/products?category=${encodeURIComponent(cat.name)}`}
                      className="group p-4 bg-slate-50 hover:bg-white border border-slate-200 hover:border-blue-300 rounded-xl transition-all flex items-start gap-3"
                    >
                      <div className="w-10 h-10 rounded-lg bg-slate-900 text-white group-hover:bg-blue-600 transition-colors flex items-center justify-center shrink-0">
                        <CategoryIcon name={cat.iconName} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display font-semibold text-sm text-slate-900 group-hover:text-blue-700 truncate">
                          {cat.name}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                          {cat.description || 'Browse verified deals'}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          }

          if (section.key === 'guides') {
            const guides = publishedGuides.slice(0, section.maxItems || 3);
            if (guides.length === 0) return null;
            return (
              <section key={section.id} className="py-12">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900">{section.title}</h2>
                    {section.description && (
                      <p className="text-sm text-slate-600 mt-1">{section.description}</p>
                    )}
                  </div>
                  <Link
                    to="/guides"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                  >
                    <span>All Guides & Articles</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {guides.map((article) => (
                    <Link
                      key={article.id}
                      to={`/blog/${article.slug}`}
                      className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 hover:shadow-sm transition-all"
                    >
                      <div className="aspect-[16/9] bg-slate-100 overflow-hidden border-b border-slate-100">
                        <img
                          src={resolveAssetSrc(article.coverImage, GENERATED_IMAGES.networkGuide)}
                          alt={article.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col">
                        <div className="text-xs text-slate-500 mb-2">
                          <span className="capitalize font-medium text-blue-700">{article.type}</span>
                          {article.category && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span>{article.category}</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-blue-700 line-clamp-2 mb-2">
                          {article.title}
                        </h3>
                        <p className="text-sm text-slate-600 line-clamp-2 mb-4">{article.excerpt}</p>
                        <span className="mt-auto text-xs font-semibold text-blue-600 inline-flex items-center gap-1">
                          Read Guide <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          }

          const items = getProductsForSection(section);
          if (items.length === 0) return null;

          return (
            <React.Fragment key={section.id}>
              <section className="py-12">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-slate-900">{section.title}</h2>
                    {section.description && (
                      <p className="text-sm text-slate-600 mt-1">{section.description}</p>
                    )}
                  </div>
                  <Link
                    to={getSectionViewAllLink(section)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {items.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </section>

              {idx === 2 && midBanner && (
                <section className="py-8">
                  <div className="bg-slate-900 text-white rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-1.5">
                      <h3 className="font-display text-xl font-bold">{midBanner.title}</h3>
                      {midBanner.subtitle && (
                        <p className="text-sm text-slate-300">{midBanner.subtitle}</p>
                      )}
                    </div>
                    {midBanner.ctaText && midBanner.ctaUrl && (
                      <Link
                        to={midBanner.ctaUrl}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{midBanner.ctaText}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </section>
              )}
            </React.Fragment>
          );
        })}

        {/* Newsletter Subscription */}
        <section className="py-12">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 uppercase tracking-wider">
                <Mail className="w-4 h-4" />
                <span>Weekly Price Drop Alerts</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Get Philippine Tech & Piso WiFi Deals in Your Inbox
              </h2>
              <p className="text-sm text-slate-600">
                Receive curated Shopee and Lazada hardware discounts on MikroTik routers, ESP32 kits, and coin acceptors.
              </p>
            </div>

            <form onSubmit={handleNewsletter} className="w-full lg:max-w-md space-y-2">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="you@example.com"
                  aria-label="Email address for deal alerts"
                  className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={newsletterStatus === 'submitting'}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {newsletterStatus === 'submitting' ? 'Subscribing...' : 'Subscribe'}
                </button>
              </div>
              {newsletterStatus === 'success' && (
                <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{newsletterMsg}</span>
                </p>
              )}
              {newsletterStatus === 'error' && (
                <p className="text-xs text-red-600">{newsletterMsg}</p>
              )}
            </form>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
