import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { GENERATED_IMAGES } from '../data/seedDefaults';
import { resolveAssetSrc } from '../lib/assetResolver';

function renderSafeMarkdownBlocks(content: string) {
  const lines = content.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-3" />;
    if (trimmed.startsWith('### ')) {
      return (
        <h3 key={i} className="font-display text-xl font-bold text-slate-900 mt-6 mb-2">
          {trimmed.slice(4)}
        </h3>
      );
    }
    if (trimmed.startsWith('## ')) {
      return (
        <h2 key={i} className="font-display text-2xl font-bold text-slate-900 mt-8 mb-3">
          {trimmed.slice(3)}
        </h2>
      );
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      return (
        <li key={i} className="ml-5 list-disc text-slate-700 leading-relaxed mb-1.5">
          {trimmed.slice(2).replace(/\*\*/g, '')}
        </li>
      );
    }
    if (/^\d+\.\s/.test(trimmed)) {
      return (
        <p key={i} className="font-medium text-slate-800 leading-relaxed mb-1.5">
          {trimmed.replace(/\*\*/g, '')}
        </p>
      );
    }
    return (
      <p key={i} className="text-slate-700 leading-relaxed mb-3">
        {trimmed.replace(/\*\*/g, '')}
      </p>
    );
  });
}

export function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { articles, products, siteSettings } = useStore();

  const article = useMemo(
    () => articles.find((a) => a.published && a.slug === slug),
    [articles, slug]
  );

  const relatedProducts = useMemo(() => {
    if (!article) return [];
    if (article.relatedProductIds && article.relatedProductIds.length > 0) {
      return products.filter((p) => p.published && article.relatedProductIds!.includes(p.id));
    }
    return products.filter((p) => p.published && p.category === article.category).slice(0, 4);
  }, [article, products]);

  if (!article) {
    return (
      <PublicLayout>
        <SeoHead title={`Article Not Found | ${siteSettings.siteName}`} description="The requested guide was not found." />
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-3">Article Not Found</h1>
          <Link to="/guides" className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg">
            Back to Buying Guides
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.seoDescription || article.excerpt,
    image: article.coverImage || GENERATED_IMAGES.networkGuide,
    author: {
      '@type': 'Person',
      name: article.authorName || 'PisoWiFiHub Editorial',
    },
  };

  return (
    <PublicLayout>
      <SeoHead
        title={article.seoTitle || `${article.title} | ${siteSettings.siteName}`}
        description={article.seoDescription || article.excerpt}
        ogImage={article.coverImage || GENERATED_IMAGES.networkGuide}
        ogType="article"
        structuredData={articleJsonLd}
      />

      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <nav className="text-xs text-slate-500 mb-4 flex items-center gap-1.5">
          <Link to="/" className="hover:text-slate-900">Home</Link>
          <span>/</span>
          <Link to="/guides" className="hover:text-slate-900">Buying Guides</Link>
          <span>/</span>
          <span className="text-slate-900 font-medium truncate">{article.title}</span>
        </nav>

        <header className="space-y-4 mb-8">
          <div className="text-xs text-slate-500">
            <span className="capitalize font-semibold text-blue-700">{article.type}</span>
            {article.category && (
              <>
                <span className="mx-1.5">·</span>
                <span>{article.category}</span>
              </>
            )}
            <span className="mx-1.5">·</span>
            <span>By {article.authorName || 'PisoWiFiHub Editorial'}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 leading-tight">
            {article.title}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">{article.excerpt}</p>
        </header>

        <div className="aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 mb-8">
          <img
            src={resolveAssetSrc(article.coverImage, GENERATED_IMAGES.networkGuide)}
            alt={article.title}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>

        <div className="prose-slate max-w-none text-base">
          {renderSafeMarkdownBlocks(article.content)}
        </div>

        {relatedProducts.length > 0 && (
          <section className="mt-14 pt-10 border-t border-slate-200">
            <h2 className="font-display text-xl font-bold text-slate-900 mb-6">
              Featured Hardware Mentioned in This Guide
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </article>
    </PublicLayout>
  );
}
