import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Star, Wifi } from 'lucide-react';
import { resolveAssetSrc } from '../lib/assetResolver';
import type { Product } from '../types/models';
import { useStore } from '../context/StoreContext';

export function formatPhp(amount: number, symbol = '₱'): string {
  return `${symbol}${amount.toLocaleString('en-PH', { maximumFractionDigits: 0 })}`;
}

export function getBuyNowHref(product: Product, sourcePath: string): string {
  if (product.fromFirestore) {
    return `#/go/${encodeURIComponent(product.id)}?src=${encodeURIComponent(sourcePath)}`;
  }
  return product.affiliateUrl.startsWith('https://') ? product.affiliateUrl : '#/products';
}

export function ProductCard({ product }: { product: Product }) {
  const { siteSettings } = useStore();
  const location = useLocation();
  const [imgError, setImgError] = useState(false);

  const symbol = siteSettings.currencySymbol || '₱';
  const hasDiscount =
    product.regularPrice > product.discountedPrice && product.discountPercentage > 0;
  const primaryImage = resolveAssetSrc(product.images?.[0]);
  const buyHref = getBuyNowHref(product, location.pathname);

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300">
      <Link
        to={`/product/${product.slug}`}
        className="relative aspect-[4/3] bg-slate-50 overflow-hidden block border-b border-slate-100"
      >
        {primaryImage && !imgError ? (
          <img
            src={primaryImage}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-4 text-center">
            <Wifi className="w-8 h-8 mb-2 text-blue-600" />
            <span className="text-xs font-medium text-slate-600 line-clamp-2">{product.category}</span>
          </div>
        )}

        {hasDiscount && (
          <span className="absolute top-3 left-3 bg-blue-600 text-white text-xs font-semibold px-2.5 py-1 rounded-md tabular-nums">
            -{product.discountPercentage}% OFF
          </span>
        )}
      </Link>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 truncate">
          <span className="truncate">{product.category}</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-700 font-medium shrink-0">{product.affiliatePlatform}</span>
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="font-display font-semibold text-[15px] leading-snug text-slate-900 hover:text-blue-700 transition-colors line-clamp-2 mb-2"
        >
          {product.name}
        </Link>

        <div className="text-xs text-slate-500 mb-3 truncate">
          Merchant: <span className="text-slate-700">{product.merchantName}</span>
        </div>

        {product.rating !== undefined && product.rating > 0 && product.reviewCount !== undefined && product.reviewCount > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600 mb-3 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
            <span className="font-semibold text-slate-800">{product.rating.toFixed(1)}</span>
            <span className="text-slate-400">({product.reviewCount} reviews)</span>
          </div>
        )}

        <div className="mt-auto pt-3 border-t border-slate-100">
          <div className="flex items-baseline gap-2 mb-3">
            <span className="font-mono-tabular text-lg font-bold text-slate-900">
              {formatPhp(product.discountedPrice, symbol)}
            </span>
            {hasDiscount && (
              <span className="font-mono-tabular text-xs text-slate-400 line-through">
                {formatPhp(product.regularPrice, symbol)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              to={`/product/${product.slug}`}
              className="inline-flex items-center justify-center px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              View Details
            </Link>
            <a
              href={buyHref}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Buy Now</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
          <p className="mt-2 text-[11px] text-slate-400 leading-tight">
            Affiliate link · Opens {product.affiliatePlatform}
          </p>
        </div>
      </div>
    </article>
  );
}
