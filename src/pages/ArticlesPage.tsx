import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { GENERATED_IMAGES } from '../data/seedDefaults';
import { resolveAssetSrc } from '../lib/assetResolver';

export function ArticlesPage({ filterType }: { filterType?: 'guide' | 'blog' }) {
  const { articles, siteSettings } = useStore();
  const [selectedType, setSelectedType] = useState<'all' | 'guide' | 'blog' | 'review'>(
    filterType || 'all'
  );

  const visibleArticles = useMemo(() => {
    const pub = articles.filter((a) => a.published);
    if (selectedType === 'all') return pub;
    return pub.filter((a) => a.type === selectedType);
  }, [articles, selectedType]);

  const titleLabel =
    filterType === 'guide' ? 'Buying Guides' : 'Articles & Tech Blog';

  return (
    <PublicLayout>
      <SeoHead
        title={`${titleLabel} | ${siteSettings.siteName}`}
        description="Practical Philippine buying guides, Piso WiFi setup tutorials, router comparisons, and ESP32 hardware articles."
      />

      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <nav className="text-xs text-slate-500 mb-2">
            <Link to="/" className="hover:text-slate-900">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-slate-900 font-medium">{titleLabel}</span>
          </nav>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">{titleLabel}</h1>
              <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
                Step-by-step hardware recommendations, router benchmarks, and setup checklists for Philippine buyers.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
              {(['all', 'guide', 'blog'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedType(t)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors ${
                    selectedType === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'guide' ? 'Guides' : 'Articles'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {visibleArticles.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-600">
            No published articles match this filter yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {visibleArticles.map((article) => (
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
                    <span className="capitalize font-semibold text-blue-700">{article.type}</span>
                    {article.category && (
                      <>
                        <span className="mx-1.5">·</span>
                        <span>{article.category}</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display font-bold text-lg text-slate-900 group-hover:text-blue-700 mb-2 line-clamp-2">
                    {article.title}
                  </h2>
                  <p className="text-sm text-slate-600 line-clamp-3 mb-4">{article.excerpt}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600">
                    Read Full Guide <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
