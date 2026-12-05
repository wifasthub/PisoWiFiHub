import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Link2, Loader2, Plus, RefreshCw, Star, Trash2, Upload, X } from 'lucide-react';
import { GENERATED_IMAGES } from '../../data/seedDefaults';
import { resolveAssetSrc } from '../../lib/assetResolver';
import {
  fetchLinkMetadata,
  saveProduct,
  slugify,
  uploadImageToStorage,
  type LinkMetadataPreview,
} from '../../lib/firestoreService';
import type {
  AffiliatePlatformName,
  Category,
  Product,
  ProductAvailability,
  ProductSpec,
} from '../../types/models';

interface AdminProductModalProps {
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export function AdminProductModal({
  product,
  categories,
  onClose,
  onSaved,
}: AdminProductModalProps) {
  const [affiliateUrl, setAffiliateUrl] = useState(product?.affiliateUrl || '');
  const [name, setName] = useState(product?.name || '');
  const [slug, setSlug] = useState(product?.slug || '');
  const [description, setDescription] = useState(product?.description || '');
  const [category, setCategory] = useState(
    product?.category || categories[0]?.name || 'Piso WiFi Equipment'
  );
  const [subcategory, setSubcategory] = useState(product?.subcategory || '');
  const [regularPrice, setRegularPrice] = useState(String(product?.regularPrice ?? 0));
  const [discountedPrice, setDiscountedPrice] = useState(String(product?.discountedPrice ?? 0));
  const [merchantName, setMerchantName] = useState(product?.merchantName || '');
  const [affiliatePlatform, setAffiliatePlatform] = useState<AffiliatePlatformName>(
    product?.affiliatePlatform || 'Shopee'
  );
  const [originalUrl, setOriginalUrl] = useState(product?.originalUrl || '');
  const [rating, setRating] = useState(product?.rating !== undefined ? String(product.rating) : '');
  const [reviewCount, setReviewCount] = useState(
    product?.reviewCount !== undefined ? String(product.reviewCount) : ''
  );
  const [availability, setAvailability] = useState<ProductAvailability>(
    product?.availability || 'in_stock'
  );
  const [featured, setFeatured] = useState(Boolean(product?.featured));
  const [trending, setTrending] = useState(Boolean(product?.trending));
  const [isDeal, setIsDeal] = useState(product ? Boolean(product.isDeal) : true);
  const [dealExpiresAt, setDealExpiresAt] = useState(product?.dealExpiresAt || '');
  const [published, setPublished] = useState(product ? product.published : true);
  const [publishAt, setPublishAt] = useState(product?.publishAt || '');
  const [seoTitle, setSeoTitle] = useState(product?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(product?.seoDescription || '');
  const [seoKeywords, setSeoKeywords] = useState(product?.seoKeywords || '');

  const [images, setImages] = useState<string[]>(
    product?.images?.length ? product.images : [GENERATED_IMAGES.pisoWifiVendo]
  );
  const [newImageUrl, setNewImageUrl] = useState('');
  const [specs, setSpecs] = useState<ProductSpec[]>(
    product?.specifications?.length ? product.specifications : [{ label: 'Condition', value: 'Brand New' }]
  );

  const [fetchingLink, setFetchingLink] = useState(false);
  const [previewInfo, setPreviewInfo] = useState<LinkMetadataPreview | null>(null);
  const [showCustomFields, setShowCustomFields] = useState(Boolean(product));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const regNum = Number(regularPrice) || 0;
  const discNum = Number(discountedPrice) || 0;
  const calcPercent = regNum > discNum && regNum > 0 ? Math.round(((regNum - discNum) / regNum) * 100) : 0;

  const handleFetchLink = async (targetUrl?: string) => {
    const urlToFetch = (targetUrl ?? affiliateUrl).trim();
    if (!urlToFetch.startsWith('https://')) {
      setError('Affiliate link must start with https://');
      return;
    }
    setFetchingLink(true);
    setError(null);
    try {
      const meta = await fetchLinkMetadata(urlToFetch);
      setPreviewInfo(meta);
      setName(meta.name);
      setSlug(slugify(meta.name));
      setDescription(meta.description);
      setImages([meta.image]);
      setMerchantName(meta.merchantName);
      setAffiliatePlatform(meta.affiliatePlatform);
      setCategory(meta.category);
      setOriginalUrl(meta.resolvedUrl);
      if (meta.discountedPrice > 0) {
        setDiscountedPrice(String(meta.discountedPrice));
        setRegularPrice(String(meta.regularPrice || meta.discountedPrice));
      }
      if (meta.rating !== undefined) setRating(String(meta.rating));
      if (meta.reviewCount !== undefined) setReviewCount(String(meta.reviewCount));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to preview link.');
    } finally {
      setFetchingLink(false);
    }
  };

  // Automatically preview existing product link when opening edit modal
  useEffect(() => {
    if (product && !previewInfo) {
      setPreviewInfo({
        url: product.affiliateUrl,
        resolvedUrl: product.originalUrl || product.affiliateUrl,
        name: product.name,
        description: product.description,
        image: product.images[0] || GENERATED_IMAGES.pisoWifiVendo,
        regularPrice: product.regularPrice,
        discountedPrice: product.discountedPrice,
        merchantName: product.merchantName,
        affiliatePlatform: product.affiliatePlatform,
        category: product.category,
        rating: product.rating,
        reviewCount: product.reviewCount,
        extractionMode: 'live-metadata',
      });
    }
  }, [product, previewInfo]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadImageToStorage(file, 'products');
      setImages((prev) => [url, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (!affiliateUrl.trim().startsWith('https://')) {
        throw new Error('Affiliate URL must start with https://');
      }
      if (!name.trim()) {
        throw new Error('Paste an affiliate link and click Fetch Details first.');
      }

      await saveProduct({
        id: product?.id,
        name,
        slug: slug || slugify(name),
        description: description || `Verified ${affiliatePlatform} listing for ${name}.`,
        specifications: specs.filter((s) => s.label.trim() && s.value.trim()),
        images,
        category,
        subcategory,
        regularPrice: regNum,
        discountedPrice: discNum,
        discountPercentage: calcPercent,
        merchantName: merchantName || `${affiliatePlatform} Merchant`,
        affiliatePlatform,
        affiliateUrl,
        originalUrl,
        ...(rating !== '' ? { rating: Number(rating) } : {}),
        ...(reviewCount !== '' ? { reviewCount: Number(reviewCount) } : {}),
        availability,
        featured,
        trending,
        isDeal,
        ...(dealExpiresAt ? { dealExpiresAt } : {}),
        published,
        ...(publishAt ? { publishAt } : {}),
        clickCount: product?.clickCount || 0,
        seoTitle,
        seoDescription,
        seoKeywords,
      });
      onSaved(product ? 'Product and affiliate link updated in Firestore.' : 'Product added from affiliate link.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {product ? 'Edit Product & Affiliate Link' : 'Add Product by Affiliate Link'}
            </h2>
            <p className="text-xs text-slate-500">
              Paste your affiliate link below to automatically preview the product image, description, and amount.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-900">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Step 1: Link-First Input */}
          <div className="bg-slate-950 text-white rounded-xl p-5 space-y-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-blue-300 uppercase tracking-wider">
              <Link2 className="w-4 h-4" />
              <span>Affiliate Link (https://...)</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                required
                value={affiliateUrl}
                onChange={(e) => setAffiliateUrl(e.target.value)}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text').trim();
                  if (pasted.startsWith('https://')) {
                    setTimeout(() => handleFetchLink(pasted), 50);
                  }
                }}
                placeholder="Paste Shopee, Lazada, Amazon, or partner product link..."
                className="flex-1 px-3.5 py-2.5 text-xs font-mono text-slate-900 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                disabled={fetchingLink}
                onClick={() => handleFetchLink()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                {fetchingLink ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                <span>{fetchingLink ? 'Fetching...' : 'Fetch & Preview'}</span>
              </button>
            </div>
          </div>

          {/* Live Preview Card (Auto-populated Image, Description, Amount, Merchant, Platform) */}
          {(name || previewInfo) && (
            <div className="border border-slate-200 rounded-xl bg-slate-50 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">Link Preview (Image, Description & Amount)</span>
                <span className="text-slate-500">
                  {previewInfo?.extractionMode === 'live-metadata' ? 'Live page metadata' : 'Parsed from link'}
                </span>
              </div>
              <div className="p-4 flex flex-col sm:flex-row gap-5">
                <div className="w-full sm:w-44 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
                  <img
                    src={resolveAssetSrc(images[0], GENERATED_IMAGES.pisoWifiVendo)}
                    alt={name || 'Product preview'}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="text-xs text-slate-500">
                    <span>{category}</span>
                    <span className="mx-1.5">·</span>
                    <span className="font-semibold text-slate-800">{affiliatePlatform}</span>
                    <span className="mx-1.5">·</span>
                    <span>{merchantName || 'Merchant'}</span>
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                    {name}
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                    {description}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-tabular text-lg font-bold text-slate-900">
                        ₱{discNum.toLocaleString()}
                      </span>
                      {regNum > discNum && (
                        <span className="font-mono-tabular text-xs text-slate-400 line-through">
                          ₱{regNum.toLocaleString()}
                        </span>
                      )}
                      {calcPercent > 0 && (
                        <span className="text-xs font-semibold text-blue-700">-{calcPercent}%</span>
                      )}
                    </div>
                    {rating && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-700 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {rating} ({reviewCount || 0})
                      </span>
                    )}
                  </div>

                  {/* Quick Price input if merchant hid price from automated fetch */}
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <label className="text-[11px] font-semibold text-slate-600">Amount (₱):</label>
                      <input
                        type="number"
                        min="0"
                        value={discountedPrice}
                        onChange={(e) => {
                          setDiscountedPrice(e.target.value);
                          if (Number(regularPrice) === 0) {
                            setRegularPrice(e.target.value);
                          }
                        }}
                        className="w-24 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[11px] font-semibold text-slate-600">Regular (₱):</label>
                      <input
                        type="number"
                        min="0"
                        value={regularPrice}
                        onChange={(e) => setRegularPrice(e.target.value)}
                        className="w-24 px-2 py-1 text-xs font-mono-tabular bg-white border border-slate-300 rounded"
                      />
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
                      Published
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Optional Details Expander */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowCustomFields((v) => !v)}
              className="w-full px-4 py-3 bg-white hover:bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-700"
            >
              <span>Customize Product Text, Image, Category & SEO (Optional)</span>
              {showCustomFields ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showCustomFields && (
              <div className="p-5 border-t border-slate-200 space-y-5 bg-white">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (!product) setSlug(slugify(e.target.value));
                      }}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">URL Slug *</label>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(slugify(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Merchant Name</label>
                    <input
                      type="text"
                      value={merchantName}
                      onChange={(e) => setMerchantName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Availability</label>
                    <select
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value as ProductAvailability)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    >
                      <option value="in_stock">In Stock</option>
                      <option value="limited_stock">Limited Stock</option>
                      <option value="out_of_stock">Out of Stock</option>
                      <option value="preorder">Pre-Order</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>

                {/* Images */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Images</label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
                      <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" disabled={uploading} />
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="Paste https:// image URL..."
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newImageUrl.trim()) {
                          setImages((prev) => [newImageUrl.trim(), ...prev]);
                          setNewImageUrl('');
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {images.map((img, i) => (
                      <div key={i} className="relative w-20 h-16 rounded border border-slate-200 overflow-hidden">
                        <img src={resolveAssetSrc(img)} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        {images.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                            className="absolute top-0.5 right-0.5 bg-slate-900/80 text-white p-0.5 rounded"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Specs */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">Specifications</label>
                    <button
                      type="button"
                      onClick={() => setSpecs((prev) => [...prev, { label: '', value: '' }])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Spec
                    </button>
                  </div>
                  {specs.map((spec, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        value={spec.label}
                        onChange={(e) =>
                          setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s)))
                        }
                        placeholder="Label"
                        className="w-1/3 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                      />
                      <input
                        type="text"
                        value={spec.value}
                        onChange={(e) =>
                          setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s)))
                        }
                        placeholder="Value"
                        className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Flags & SEO */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
                    Featured
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input type="checkbox" checked={trending} onChange={(e) => setTrending(e.target.checked)} />
                    Trending
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input type="checkbox" checked={isDeal} onChange={(e) => setIsDeal(e.target.checked)} />
                    Today's Deal
                  </label>
                  <input
                    type="text"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    placeholder="Subcategory"
                    className="px-2.5 py-1 text-xs border border-slate-200 rounded"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="date"
                    value={dealExpiresAt}
                    onChange={(e) => setDealExpiresAt(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded"
                  />
                  <input
                    type="date"
                    value={publishAt}
                    onChange={(e) => setPublishAt(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded"
                  />
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="SEO Title"
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder="SEO Description"
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded"
                  />
                  <input
                    type="text"
                    value={seoKeywords}
                    onChange={(e) => setSeoKeywords(e.target.value)}
                    placeholder="SEO Keywords"
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg"
            >
              {saving ? 'Saving...' : product ? 'Save Changes' : 'Publish Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
