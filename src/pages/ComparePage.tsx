import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Plus, Star, X } from 'lucide-react';
import { formatPhp, getBuyNowHref } from '../components/ProductCard';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { resolveAssetSrc } from '../lib/assetResolver';

export function ComparePage() {
  const { products, siteSettings } = useStore();
  const [searchParams] = useSearchParams();
  const published = useMemo(() => products.filter((p) => p.published), [products]);

  const initialIds = useMemo(() => {
    const addParam = searchParams.get('add');
    const defaults = published.slice(0, 3).map((p) => p.id);
    if (addParam && published.some((p) => p.id === addParam) && !defaults.includes(addParam)) {
      return [addParam, ...defaults.slice(0, 2)];
    }
    return defaults;
  }, [published, searchParams]);

  const [selectedIds, setSelectedIds] = useState<string[]>(initialIds);
  const [addSelection, setAddSelection] = useState('');

  const selectedProducts = useMemo(
    () => selectedIds.map((id) => published.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [selectedIds, published]
  );

  const symbol = siteSettings.currencySymbol || '₱';

  const handleAdd = () => {
    if (addSelection && !selectedIds.includes(addSelection) && selectedIds.length < 4) {
      setSelectedIds((prev) => [...prev, addSelection]);
      setAddSelection('');
    }
  };

  return (
    <PublicLayout>
      <SeoHead
        title={`Price Comparison | ${siteSettings.siteName}`}
        description="Compare prices, specifications, merchants, and discounts across Piso WiFi hardware and networking gear."
      />

      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <nav className="text-xs text-slate-500 mb-2">
            <Link to="/" className="hover:text-slate-900">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-slate-900 font-medium">Price Comparison</span>
          </nav>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Side-by-Side Price & Hardware Comparison
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Compare up to 4 products side by side by ₱ price, discount percentage, merchant, and key specs.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <select
              value={addSelection}
              onChange={(e) => setAddSelection(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="">Select a product to compare...</option>
              {published
                .filter((p) => !selectedIds.includes(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatPhp(p.discountedPrice, symbol)})
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={handleAdd}
              disabled={!addSelection || selectedIds.length >= 4}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg disabled:opacity-40 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Comparing {selectedProducts.length} of 4 slots
          </p>
        </div>

        {selectedProducts.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center">
            <p className="text-sm text-slate-600">Select at least one product above to compare specifications and prices.</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="p-4 text-xs font-semibold text-slate-500 w-44">Attribute</th>
                  {selectedProducts.map((p) => (
                    <th key={p.id} className="p-4 align-top min-w-[220px]">
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <Link to={`/product/${p.slug}`} className="font-display font-semibold text-sm text-slate-900 hover:text-blue-700 line-clamp-2">
                          {p.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setSelectedIds((prev) => prev.filter((id) => id !== p.id))}
                          aria-label={`Remove ${p.name}`}
                          className="text-slate-400 hover:text-slate-800 p-1 shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <img
                        src={resolveAssetSrc(p.images[0])}
                        alt={p.name}
                        className="w-full aspect-[4/3] object-cover rounded-lg bg-slate-100 border border-slate-200"
                        referrerPolicy="no-referrer"
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                <tr>
                  <td className="p-4 font-medium text-slate-600 bg-slate-50">Current Price</td>
                  {selectedProducts.map((p) => (
                    <td key={p.id} className="p-4 font-mono-tabular font-bold text-lg text-slate-900">
                      {formatPhp(p.discountedPrice, symbol)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-slate-600 bg-slate-50">Regular Price</td>
                  {selectedProducts.map((p) => (
                    <td key={p.id} className="p-4 font-mono-tabular text-slate-500 line-through">
                      {formatPhp(p.regularPrice, symbol)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-slate-600 bg-slate-50">Discount</td>
                  {selectedProducts.map((p) => (
                    <td key={p.id} className="p-4 font-mono-tabular font-semibold text-blue-700">
                      {p.discountPercentage > 0 ? `${p.discountPercentage}% OFF` : '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-slate-600 bg-slate-50">Platform</td>
                  {selectedProducts.map((p) => (
                    <td key={p.id} className="p-4 text-slate-800">{p.affiliatePlatform}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-slate-600 bg-slate-50">Merchant</td>
                  {selectedProducts.map((p) => (
                    <td key={p.id} className="p-4 text-slate-700">{p.merchantName}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-slate-600 bg-slate-50">Rating</td>
                  {selectedProducts.map((p) => (
                    <td key={p.id} className="p-4 tabular-nums">
                      {p.rating ? (
                        <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {p.rating.toFixed(1)} ({p.reviewCount || 0})
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-slate-600 bg-slate-50">Key Specs</td>
                  {selectedProducts.map((p) => (
                    <td key={p.id} className="p-4 align-top">
                      <ul className="space-y-1.5 text-xs text-slate-600">
                        {p.specifications.slice(0, 4).map((s, idx) => (
                          <li key={idx}>
                            <strong className="text-slate-800">{s.label}:</strong> {s.value}
                          </li>
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-slate-600 bg-slate-50">Buy Link</td>
                  {selectedProducts.map((p) => (
                    <td key={p.id} className="p-4">
                      <a
                        href={getBuyNowHref(p, '/compare')}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                      >
                        <span>Buy on {p.affiliatePlatform}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
