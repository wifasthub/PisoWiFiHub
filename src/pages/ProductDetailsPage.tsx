import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Info, Scale, ShieldAlert, Star } from 'lucide-react';
import { formatPhp, getBuyNowHref, ProductCard } from '../components/ProductCard';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { resolveAssetSrc } from '../lib/assetResolver';

export function ProductDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products, reviews, siteSettings } = useStore();
  const location = useLocation();
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const product = useMemo(
    () => products.find((p) => p.published && p.slug === slug),
    [products, slug]
  );

  const productReviews = useMemo(
    () => (product ? reviews.filter((r) => r.published && r.productId === product.id) : []),
    [product, reviews]
  );

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.published && p.id !== product.id && p.category === product.category)
      .slice(0, 4);
  }, [product, products]);

  if (!product) {
    return (
      <PublicLayout>
        <SeoHead title={`Product Not Found | ${siteSettings.siteName}`} description="The requested product could not be found." />
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-2">Product Not Found</h1>
          <p className="text-sm text-slate-600 mb-6">
            This product may have been unpublished or moved. Browse all active deals below.
          </p>
          <Link
            to="/products"
            className="inline-flex px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg"
          >
            Browse All Products
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const symbol = siteSettings.currencySymbol || '₱';
  const hasDiscount = product.regularPrice > product.discountedPrice && product.discountPercentage > 0;
  const buyHref = getBuyNowHref(product, location.pathname);
  const currentImg = resolveAssetSrc(product.images[activeImageIdx] || product.images[0]);

  const availabilityLabel: Record<string, string> = {
    in_stock: 'In Stock',
    limited_stock: 'Limited Stock',
    out_of_stock: 'Out of Stock',
    preorder: 'Pre-Order',
  };

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images,
    category: product.category,
    offers: {
      '@type': 'Offer',
      priceCurrency: siteSettings.currencyCode || 'PHP',
      price: String(product.discountedPrice),
      availability:
        product.availability === 'out_of_stock'
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      seller: {
        '@type': 'Organization',
        name: product.merchantName,
      },
    },
    ...(product.rating && product.reviewCount
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: String(product.rating),
            reviewCount: String(product.reviewCount),
          },
        }
      : {}),
  };

  return (
    <PublicLayout>
      <SeoHead
        title={product.seoTitle || `${product.name} | ${siteSettings.siteName}`}
        description={product.seoDescription || product.description.slice(0, 155)}
        ogImage={currentImg}
        ogType="product"
        structuredData={productJsonLd}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Breadcrumbs */}
        <nav className="text-xs text-slate-500 mb-6 flex flex-wrap items-center gap-1.5">
          <Link to="/" className="hover:text-slate-900">Home</Link>
          <span>/</span>
          <Link to={`/products?category=${encodeURIComponent(product.category)}`} className="hover:text-slate-900">
            {product.category}
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium truncate max-w-xs sm:max-w-md">{product.name}</span>
        </nav>

        {/* Contiguous Purchase Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-3 lg:sticky lg:top-24">
            <div className="aspect-[4/3] bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
              <img
                src={currentImg}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {product.images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImageIdx(i)}
                    className={`w-20 aspect-[4/3] rounded-lg overflow-hidden border-2 transition-colors shrink-0 ${
                      activeImageIdx === i ? 'border-blue-600' : 'border-slate-200'
                    }`}
                  >
                    <img src={resolveAssetSrc(img)} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Purchase Panel */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="text-xs text-slate-500 mb-2">
                <span>{product.category}</span>
                {product.subcategory && (
                  <>
                    <span className="mx-1.5">·</span>
                    <span>{product.subcategory}</span>
                  </>
                )}
                <span className="mx-1.5">·</span>
                <span className="text-slate-800 font-semibold">{product.affiliatePlatform}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                {product.name}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span>
                  Merchant: <strong className="text-slate-900">{product.merchantName}</strong>
                </span>
                {product.rating !== undefined && product.rating > 0 && product.reviewCount !== undefined && product.reviewCount > 0 && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <strong className="text-slate-900">{product.rating.toFixed(1)}</strong>
                    <span>({product.reviewCount} reviews)</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {availabilityLabel[product.availability] || 'In Stock'}
                </span>
              </div>
            </div>

            {/* Pricing Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-mono-tabular text-3xl font-bold text-slate-900">
                  {formatPhp(product.discountedPrice, symbol)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="font-mono-tabular text-base text-slate-400 line-through">
                      {formatPhp(product.regularPrice, symbol)}
                    </span>
                    <span className="px-2.5 py-0.5 text-xs font-semibold bg-blue-600 text-white rounded-md tabular-nums">
                      Save {product.discountPercentage}%
                    </span>
                  </>
                )}
              </div>

              {product.dealExpiresAt && (
                <p className="text-xs text-slate-600">
                  Deal schedule ends: <span className="font-semibold text-slate-900">{product.dealExpiresAt}</span>
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={buyHref}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <span>Buy Now on {product.affiliatePlatform}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
                <Link
                  to={`/compare?add=${encodeURIComponent(product.id)}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Scale className="w-4 h-4" />
                  <span>Compare</span>
                </Link>
              </div>

              <p className="text-xs text-slate-500 flex items-start gap-2 leading-relaxed pt-1">
                <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  Affiliate disclosure: Clicking Buy Now redirects via our tracked merchant link to{' '}
                  <strong>{product.affiliatePlatform}</strong>. We may earn a commission at zero extra cost to you.
                </span>
              </p>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <h2 className="font-display font-bold text-lg text-slate-900">Product Overview</h2>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>

            {/* Specifications */}
            {product.specifications && product.specifications.length > 0 && (
              <div className="space-y-3">
                <h2 className="font-display font-bold text-lg text-slate-900">Key Specifications</h2>
                <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
                  {product.specifications.map((spec, idx) => (
                    <div key={idx} className="grid grid-cols-3 text-sm">
                      <div className="bg-slate-50 px-4 py-2.5 font-medium text-slate-700">
                        {spec.label}
                      </div>
                      <div className="col-span-2 px-4 py-2.5 text-slate-900 bg-white">
                        {spec.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Verified Editorial Reviews for Product */}
        {productReviews.length > 0 && (
          <section className="mt-14 pt-10 border-t border-slate-200">
            <h2 className="font-display text-xl font-bold text-slate-900 mb-6">
              Field Reviews & Hands-On Notes
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {productReviews.map((rev) => (
                <div key={rev.id} className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-display font-semibold text-sm text-slate-900">{rev.reviewerName}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {rev.rating.toFixed(1)} / 5.0
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{rev.verdict}</p>
                  {rev.pros && (
                    <p className="text-xs text-emerald-800">
                      <strong>Pros:</strong> {rev.pros}
                    </p>
                  )}
                  {rev.cons && (
                    <p className="text-xs text-slate-600 flex items-start gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span><strong>Cons:</strong> {rev.cons}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-14 pt-10 border-t border-slate-200">
            <h2 className="font-display text-xl font-bold text-slate-900 mb-6">
              Related in {product.category}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </PublicLayout>
  );
}
