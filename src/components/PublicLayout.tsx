import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Menu, Search, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Logo } from './Logo';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { siteSettings, navItems, banners, isAdmin } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const navigate = useNavigate();

  const topBanner = banners.find((b) => b.placement === 'top' && b.active);
  const visibleNav = navItems.filter((n) => n.visible).sort((a, b) => a.order - b.order);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {topBanner && !bannerDismissed && (
        <div className="bg-slate-950 text-white text-xs py-2 px-4 border-b border-slate-800">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 truncate">
              <span className="font-medium truncate">{topBanner.title}</span>
              {topBanner.ctaText && topBanner.ctaUrl && (
                <Link
                  to={topBanner.ctaUrl}
                  className="text-blue-400 hover:text-blue-300 font-semibold underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  {topBanner.ctaText}
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="text-slate-400 hover:text-white p-1 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <Link to="/" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md">
            <Logo siteName={siteSettings.siteName} logoUrl={siteSettings.logoUrl} />
          </Link>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            {visibleNav.slice(0, 6).map((item) => (
              <Link
                key={item.id}
                to={item.path}
                className="hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Search bar + single primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search routers, ESP32, coin slot..."
                aria-label="Search tech products"
                className="w-56 lg:w-64 pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
              />
            </form>

            <Link
              to="/products"
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Browse Deals
            </Link>

            <Link
              to="/admin"
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isAdmin
                  ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isAdmin ? <ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> : <LogIn className="w-3.5 h-3.5 text-slate-600" />}
              <span>{isAdmin ? 'Admin Dashboard' : 'Admin Sign In'}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-4">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search products, brands, merchants..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </form>
            <nav className="grid grid-cols-2 gap-2">
              {visibleNav.map((item) => (
                <Link
                  key={item.id}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/compare"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg"
              >
                Compare Prices
              </Link>
              <Link
                to="/reviews"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg"
              >
                Reviews
              </Link>
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="col-span-2 px-3 py-2.5 text-sm font-semibold text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg flex items-center justify-center gap-2"
              >
                {isAdmin ? <ShieldCheck className="w-4 h-4 text-blue-600" /> : <LogIn className="w-4 h-4 text-blue-600" />}
                <span>{isAdmin ? 'Open Admin Dashboard' : 'Admin Sign In'}</span>
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-950 text-slate-300 border-t border-slate-800 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
            <div className="md:col-span-2 space-y-3">
              <div className="text-white font-display font-bold text-xl tracking-tight">
                {siteSettings.siteName}
              </div>
              <p className="text-sm text-blue-400 font-medium">{siteSettings.tagline}</p>
              <p className="text-sm text-slate-400 max-w-md leading-relaxed">
                {siteSettings.footerContent}
              </p>
              <div className="pt-2 flex flex-wrap gap-4 text-xs text-slate-400">
                <span>Currency: {siteSettings.currencyCode} ({siteSettings.currencySymbol})</span>
                <span aria-hidden="true">·</span>
                <a href={`mailto:${siteSettings.contactEmail}`} className="hover:text-white">
                  {siteSettings.contactEmail}
                </a>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-3">Shop & Discover</h3>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link to="/products" className="hover:text-white transition-colors">All Products</Link></li>
                <li><Link to="/categories" className="hover:text-white transition-colors">Categories</Link></li>
                <li><Link to="/deals" className="hover:text-white transition-colors">Today's Deals</Link></li>
                <li><Link to="/trending" className="hover:text-white transition-colors">Trending Products</Link></li>
                <li><Link to="/featured" className="hover:text-white transition-colors">Featured Products</Link></li>
                <li><Link to="/compare" className="hover:text-white transition-colors">Price Comparison</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-3">Guides & Info</h3>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link to="/guides" className="hover:text-white transition-colors">Buying Guides</Link></li>
                <li><Link to="/reviews" className="hover:text-white transition-colors">Product Reviews</Link></li>
                <li><Link to="/blog" className="hover:text-white transition-colors">Articles & Blog</Link></li>
                <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
                <li>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                    <span>{isAdmin ? 'Admin Dashboard' : 'Admin Login'}</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 space-y-3 text-xs text-slate-500">
            <p className="leading-relaxed">
              <strong className="text-slate-400">Affiliate Disclosure:</strong>{' '}
              {siteSettings.affiliateDisclosure}
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <p>© {new Date().getFullYear()} {siteSettings.siteName}. All rights reserved.</p>
              <div className="flex flex-wrap items-center gap-4">
                <Link to="/privacy" className="hover:text-slate-300">Privacy Policy</Link>
                <Link to="/terms" className="hover:text-slate-300">Terms & Conditions</Link>
                <Link to="/affiliate-disclosure" className="hover:text-slate-300">Affiliate Disclosure</Link>
                <a href="./sitemap.xml" className="hover:text-slate-300">Sitemap</a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
