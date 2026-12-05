import { Link } from 'react-router-dom';
import { ArrowRight, Star } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { formatPhp } from '../components/ProductCard';

export function ReviewsPage() {
  const { reviews, products, siteSettings } = useStore();
  const publishedReviews = reviews.filter((r) => r.published);

  return (
    <PublicLayout>
      <SeoHead
        title={`Product Reviews | ${siteSettings.siteName}`}
        description="Honest field reviews of Piso WiFi equipment, MikroTik routers, outdoor APs, and coin acceptors in the Philippines."
      />

      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <nav className="text-xs text-slate-500 mb-2">
            <Link to="/" className="hover:text-slate-900">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-slate-900 font-medium">Product Reviews</span>
          </nav>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Hardware & Deal Reviews
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Verified operator notes, pros, cons, and real-world deployment verdicts before you spend.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {publishedReviews.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-600">
            No published reviews yet. Check back soon or browse our buying guides.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {publishedReviews.map((rev) => {
              const linked = products.find((p) => p.id === rev.productId);
              return (
                <article key={rev.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs font-medium text-slate-500">{rev.reviewerName}</span>
                      <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-900 tabular-nums">
                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                        {rev.rating.toFixed(1)}
                      </span>
                    </div>
                    <h2 className="font-display font-bold text-lg text-slate-900">{rev.productName}</h2>
                    <p className="text-sm text-slate-700 leading-relaxed">{rev.verdict}</p>
                    {rev.pros && (
                      <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                        <strong>Pros:</strong> {rev.pros}
                      </p>
                    )}
                    {rev.cons && (
                      <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <strong>Cons:</strong> {rev.cons}
                      </p>
                    )}
                  </div>

                  {linked && (
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                      <span className="font-mono-tabular text-base font-bold text-slate-900">
                        {formatPhp(linked.discountedPrice, siteSettings.currencySymbol)}
                      </span>
                      <Link
                        to={`/product/${linked.slug}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        <span>View Product Deal</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
