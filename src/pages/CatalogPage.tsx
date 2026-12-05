import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import type { AffiliatePlatformName } from '../types/models';

export type CatalogMode = 'all' | 'deals' | 'trending' | 'featured';

type SortOption =
  | 'popular'
  | 'clicks'
  | 'price_asc'
  | 'price_desc'
  | 'discount'
  | 'newest';

const PAGE_SIZE = 12;

export function CatalogPage({ mode = 'all' }: { mode?: CatalogMode }) {
  const { products, categories, siteSettings } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryText, setQueryText] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all');
  const [selectedPlatform, setSelectedPlatform] = useState<string>(searchParams.get('platform') || 'all');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minDiscount, setMinDiscount] = useState(searchParams.get('minDiscount') || '0');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '0');
  const [availability, setAvailability] = useState(searchParams.get('availability') || 'all');
  const [sortBy, setSortBy] = useState<SortOption>(
    (searchParams.get('sort') as SortOption) || (mode === 'deals' ? 'discount' : mode === 'trending' ? 'clicks' : 'popular')
  );
  const [page, setPage] = useState(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  useEffect(() => {
    setQueryText(searchParams.get('q') || '');
    setSelectedCategory(searchParams.get('category') || 'all');
    setMaxPrice(searchParams.get('maxPrice') || '');
    setPage(1);
  }, [searchParams]);

  const pageMeta = useMemo(() => {
    if (mode === 'deals') {
      return {
        title: `Today's Deals | ${siteSettings.siteName}`,
        heading: "Today's Best Tech Deals",
        subtitle: 'Verified Philippine discounts and markdowns across Shopee, Lazada, and partner stores.',
      };
    }
    if (mode === 'trending') {
      return {
        title: `Trending Products | ${siteSettings.siteName}`,
        heading: 'Trending & Most Clicked Hardware',
        subtitle: 'Popular Piso WiFi equipment, routers, and maker boards shoppers are viewing right now.',
      };
    }
    if (mode === 'featured') {
      return {
        title: `Featured Products | ${siteSettings.siteName}`,
        heading: 'Featured Hardware Picks',
        subtitle: 'Editor-selected Piso WiFi kits, MikroTik routers, and dependable components.',
      };
    }
    return {
      title: `All Products | ${siteSettings.siteName}`,
      heading: 'All Affordable Tech Finds',
      subtitle: 'Search, filter by ₱ budget, compare merchants, and find dependable hardware.',
    };
  }, [mode, siteSettings.siteName]);

  const filteredProducts = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : 0;
    const maxP = maxPrice ? Number(maxPrice) : Infinity;
    const minDisc = Number(minDiscount) || 0;
    const minRat = Number(minRating) || 0;

    let list = products.filter((p) => p.published);

    if (mode === 'deals') list = list.filter((p) => p.isDeal || p.discountPercentage > 0);
    if (mode === 'trending') list = list.filter((p) => p.trending || p.clickCount > 0);
    if (mode === 'featured') list = list.filter((p) => p.featured);

    if (q) {
      list = list.filter((p) => {
        const haystack = `${p.name} ${p.category} ${p.subcategory || ''} ${p.description} ${p.merchantName} ${p.affiliatePlatform}`.toLowerCase();
        return haystack.includes(q);
      });
    }

    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category.toLowerCase() === selectedCategory.toLowerCase());
    }
    if (selectedPlatform !== 'all') {
      list = list.filter((p) => p.affiliatePlatform === (selectedPlatform as AffiliatePlatformName));
    }
    if (minP > 0) list = list.filter((p) => p.discountedPrice >= minP);
    if (maxP < Infinity) list = list.filter((p) => p.discountedPrice <= maxP);
    if (minDisc > 0) list = list.filter((p) => p.discountPercentage >= minDisc);
    if (minRat > 0) list = list.filter((p) => (p.rating || 0) >= minRat);
    if (availability !== 'all') list = list.filter((p) => p.availability === availability);

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return a.discountedPrice - b.discountedPrice;
        case 'price_desc':
          return b.discountedPrice - a.discountedPrice;
        case 'discount':
          return b.discountPercentage - a.discountPercentage;
        case 'clicks':
          return (b.clickCount || 0) - (a.clickCount || 0);
        case 'newest':
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        case 'popular':
        default:
          return (b.reviewCount || 0) + (b.clickCount || 0) - ((a.reviewCount || 0) + (a.clickCount || 0));
      }
    });
  }, [
    products,
    mode,
    queryText,
    selectedCategory,
    selectedPlatform,
    minPrice,
    maxPrice,
    minDiscount,
    minRating,
    availability,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const paginated = filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const resetFilters = () => {
    setQueryText('');
    setSelectedCategory('all');
    setSelectedPlatform('all');
    setMinPrice('');
    setMaxPrice('');
    setMinDiscount('0');
    setMinRating('0');
    setAvailability('all');
    setPage(1);
    setSearchParams({});
  };

  const budgetPills = [100, 300, 500, 1000, 2000];

  return (
    <PublicLayout>
      <SeoHead title={pageMeta.title} description={pageMeta.subtitle} />

      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <nav className="text-xs text-slate-500 mb-2">
            <Link to="/" className="hover:text-slate-900">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-slate-900 font-medium">{pageMeta.heading}</span>
          </nav>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">{pageMeta.heading}</h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">{pageMeta.subtitle}</p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1">Budget shortcuts:</span>
            {budgetPills.map((cap) => {
              const active = maxPrice === String(cap);
              return (
                <button
                  key={cap}
                  type="button"
                  onClick={() => {
                    setMaxPrice(active ? '' : String(cap));
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  Under ₱{cap.toLocaleString()}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Mobile filter toggle */}
          <div className="lg:hidden flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowMobileFilters((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-white border border-slate-200 rounded-lg"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{showMobileFilters ? 'Hide Filters' : 'Filters'}</span>
            </button>
            <span className="text-xs text-slate-500 tabular-nums">
              {filteredProducts.length} products found
            </span>
          </div>

          {/* Filter Sidebar */}
          <aside className={`lg:w-64 shrink-0 space-y-6 ${showMobileFilters ? 'block' : 'hidden lg:block'}`}>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-sm text-slate-900 flex items-center gap-1.5">
                  <Filter className="w-4 h-4 text-blue-600" />
                  <span>Filter Products</span>
                </h2>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Search</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="search"
                    value={queryText}
                    onChange={(e) => {
                      setQueryText(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Name, brand, merchant..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Category</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  <option value="all">All Categories</option>
                  {categories.filter((c) => c.active).map((cat) => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Platform</label>
                <select
                  value={selectedPlatform}
                  onChange={(e) => {
                    setSelectedPlatform(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  <option value="all">All Platforms</option>
                  <option value="Shopee">Shopee</option>
                  <option value="Lazada">Lazada</option>
                  <option value="Amazon">Amazon</option>
                  <option value="Other">Other Merchants</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Price Range (₱)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    value={minPrice}
                    onChange={(e) => {
                      setMinPrice(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Min ₱"
                    className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  <input
                    type="number"
                    min="0"
                    value={maxPrice}
                    onChange={(e) => {
                      setMaxPrice(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Max ₱"
                    className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Min Discount</label>
                <select
                  value={minDiscount}
                  onChange={(e) => {
                    setMinDiscount(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="0">Any Discount</option>
                  <option value="10">10% Off or More</option>
                  <option value="20">20% Off or More</option>
                  <option value="30">30% Off or More</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Min Rating</label>
                <select
                  value={minRating}
                  onChange={(e) => {
                    setMinRating(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="0">Any Rating</option>
                  <option value="4">4.0★ & Up</option>
                  <option value="4.5">4.5★ & Up</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Availability</label>
                <select
                  value={availability}
                  onChange={(e) => {
                    setAvailability(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="all">All Statuses</option>
                  <option value="in_stock">In Stock</option>
                  <option value="limited_stock">Limited Stock</option>
                  <option value="preorder">Pre-Order</option>
                </select>
              </div>
            </div>
          </aside>

          {/* Product Grid */}
          <div className="flex-1">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-200">
              <p className="text-sm text-slate-600 tabular-nums">
                Showing <span className="font-semibold text-slate-900">{filteredProducts.length}</span> results
              </p>

              <div className="flex items-center gap-2">
                <label htmlFor="catalog-sort" className="text-xs font-medium text-slate-500">
                  Sort by:
                </label>
                <select
                  id="catalog-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  <option value="popular">Most Popular</option>
                  <option value="clicks">Most Clicked</option>
                  <option value="discount">Biggest Discount</option>
                  <option value="price_asc">Lowest Price (₱)</option>
                  <option value="price_desc">Highest Price (₱)</option>
                  <option value="newest">Newest Added</option>
                </select>
              </div>
            </div>

            {paginated.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center">
                <h3 className="font-display font-bold text-lg text-slate-900 mb-2">
                  No matching products found
                </h3>
                <p className="text-sm text-slate-600 mb-5">
                  Try widening your ₱ price range or clearing category filters.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-5 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {paginated.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="px-3.5 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-xs text-slate-600 px-3 tabular-nums">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="px-3.5 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
