import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ROOT_ADMIN_EMAIL } from '../../lib/firebase';
import { resolveAssetSrc } from '../../lib/assetResolver';
import {
  fetchLinkMetadata,
  markContactMessageReviewed,
  removeBanner,
  removeCategory,
  removeNavItem,
  saveAdminRole,
  saveAffiliatePlatform,
  saveBanner,
  saveCategory,
  saveHomepageSection,
  saveNavItem,
  saveProduct,
  saveSiteSettings,
  slugify,
  updateUserAccountStatus,
  uploadImageToStorage,
  type LinkMetadataPreview,
} from '../../lib/firestoreService';
import type {
  AdminRecord,
  AffiliatePlatform,
  Banner,
  Category,
  ClickEvent,
  ContactMessage,
  HomepageSection,
  NavItem,
  Product,
  SiteSettings,
  UserProfile,
} from '../../types/models';

// 1. Category Manager
export function CategoryManagerPanel({
  categories,
  onSuccess,
  onError,
}: {
  categories: Category[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [iconName, setIconName] = useState('Package');
  const [order, setOrder] = useState('1');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sorted = useMemo(() => [...categories].sort((a, b) => a.order - b.order), [categories]);

  const loadForEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setImageUrl(cat.imageUrl || '');
    setIconName(cat.iconName || 'Package');
    setOrder(String(cat.order));
    setActive(cat.active);
  };

  const resetForm = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setImageUrl('');
    setIconName('Package');
    setOrder(String(sorted.length + 1));
    setActive(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCategory({
        id: editing?.id,
        name,
        slug: slug || slugify(name),
        description,
        imageUrl,
        iconName,
        order: Number(order) || 1,
        active,
      });
      onSuccess(editing ? 'Category updated.' : 'Category created.');
      resetForm();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const moveOrder = async (cat: Category, dir: -1 | 1) => {
    const idx = sorted.findIndex((c) => c.id === cat.id);
    const swap = sorted[idx + dir];
    if (!swap) return;
    try {
      await Promise.all([
        saveCategory({ ...cat, order: swap.order }),
        saveCategory({ ...swap, order: cat.order }),
      ]);
      onSuccess(`Reordered "${cat.name}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to reorder.');
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const url = await uploadImageToStorage(f, 'categories');
      setImageUrl(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form onSubmit={handleSave} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 self-start">
        <h3 className="font-display font-bold text-base text-slate-900">
          {editing ? `Edit: ${editing.name}` : 'Add New Category'}
        </h3>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!editing) setSlug(slugify(e.target.value));
            }}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Slug *</label>
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(slugify(e.target.value))}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Order</label>
            <input
              type="number"
              min="0"
              value={order}
              onChange={(e) => setOrder(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Icon</label>
            <select
              value={iconName}
              onChange={(e) => setIconName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            >
              {['Wifi', 'Router', 'Network', 'Radio', 'Cable', 'Cpu', 'Box', 'Coins', 'Printer', 'CircuitBoard', 'BatteryCharging', 'Camera', 'Laptop', 'Smartphone', 'Package'].map((ic) => (
                <option key={ic} value={ic}>{ic}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-700">Category Image URL</label>
            <label className="text-[11px] font-semibold text-blue-600 cursor-pointer inline-flex items-center gap-1">
              <Upload className="w-3 h-3" /> Upload
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          <input
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Active on storefront
        </label>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
          >
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Category'}
          </button>
          {editing && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sorted.map((cat, idx) => (
                <tr key={cat.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">
                    <div className="inline-flex items-center gap-1">
                      <span>{cat.order}</span>
                      <button type="button" disabled={idx === 0} onClick={() => moveOrder(cat, -1)} className="p-0.5 text-slate-400 hover:text-slate-900 disabled:opacity-30">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" disabled={idx === sorted.length - 1} onClick={() => moveOrder(cat, 1)} className="p-0.5 text-slate-400 hover:text-slate-900 disabled:opacity-30">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-slate-900">{cat.name}</div>
                    <div className="text-xs text-slate-500 font-mono">{cat.slug}</div>
                  </td>
                  <td className="py-2.5 px-4 text-xs">
                    {cat.active ? (
                      <span className="text-emerald-700 font-semibold">Active</span>
                    ) : (
                      <span className="text-slate-400">Hidden</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => loadForEdit(cat)}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Edit
                    </button>
                    {confirmDeleteId === cat.id ? (
                      <span className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await removeCategory(cat.id, cat.name);
                              setConfirmDeleteId(null);
                              onSuccess(`Deleted "${cat.name}".`);
                            } catch (err) {
                              onError(err instanceof Error ? err.message : 'Delete failed.');
                            }
                          }}
                          className="text-xs font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded hover:bg-red-100"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs text-slate-500 hover:text-slate-800"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(cat.id)}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// 2. Homepage & Banner Editor
export function HomepageEditorPanel({
  siteSettings,
  sections,
  banners,
  products,
  onSuccess,
  onError,
}: {
  siteSettings: SiteSettings;
  sections: HomepageSection[];
  banners: Banner[];
  products: Product[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [heroTitle, setHeroTitle] = useState(siteSettings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(siteSettings.heroSubtitle);
  const [heroImageUrl, setHeroImageUrl] = useState(siteSettings.heroImageUrl || '');
  const [heroButtonText, setHeroButtonText] = useState(siteSettings.heroButtonText);
  const [heroButtonUrl, setHeroButtonUrl] = useState(siteSettings.heroButtonUrl);
  const [savingHero, setSavingHero] = useState(false);

  const [sectionDrafts, setSectionDrafts] = useState<HomepageSection[]>(
    [...sections].sort((a, b) => a.order - b.order)
  );
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCtaText, setBannerCtaText] = useState('Shop Deals');
  const [bannerCtaUrl, setBannerCtaUrl] = useState('/deals');
  const [bannerPlacement, setBannerPlacement] = useState<'top' | 'mid' | 'deals'>('mid');

  const handleSaveHero = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingHero(true);
    try {
      await saveSiteSettings({
        ...siteSettings,
        heroTitle,
        heroSubtitle,
        heroImageUrl,
        heroButtonText,
        heroButtonUrl,
      });
      onSuccess('Hero configuration saved.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save hero.');
    } finally {
      setSavingHero(false);
    }
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const url = await uploadImageToStorage(f, 'banners');
      setHeroImageUrl(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleSaveSection = async (sec: HomepageSection) => {
    try {
      await saveHomepageSection(sec);
      onSuccess(`Saved section "${sec.title}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save section.');
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveBanner({
        title: bannerTitle,
        subtitle: bannerSubtitle,
        ctaText: bannerCtaText,
        ctaUrl: bannerCtaUrl,
        placement: bannerPlacement,
        active: true,
        order: banners.length + 1,
      });
      setBannerTitle('');
      setBannerSubtitle('');
      onSuccess('Promotional banner added.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to add banner.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Form */}
      <form onSubmit={handleSaveHero} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base text-slate-900">Homepage Hero Configuration</h3>
          <button
            type="submit"
            disabled={savingHero}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingHero ? 'Saving...' : 'Save Hero'}</span>
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hero Headline</label>
            <input
              type="text"
              required
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">Hero Image URL</label>
              <label className="text-[11px] font-semibold text-blue-600 cursor-pointer inline-flex items-center gap-1">
                <Upload className="w-3 h-3" /> Upload
                <input type="file" accept="image/*" onChange={handleHeroUpload} className="hidden" />
              </label>
            </div>
            <input
              type="text"
              value={heroImageUrl}
              onChange={(e) => setHeroImageUrl(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Hero Subtitle</label>
          <textarea
            rows={2}
            required
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Button Text</label>
            <input
              type="text"
              required
              value={heroButtonText}
              onChange={(e) => setHeroButtonText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Button Destination URL</label>
            <input
              type="text"
              required
              value={heroButtonUrl}
              onChange={(e) => setHeroButtonUrl(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>
      </form>

      {/* Homepage Sections */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display font-bold text-base text-slate-900">Homepage Sections (Order, Visibility & Featured Picks)</h3>
        <div className="space-y-4">
          {sectionDrafts.map((sec, idx) => (
            <div key={sec.id} className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/50">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-1">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Order</label>
                  <input
                    type="number"
                    value={sec.order}
                    onChange={(e) =>
                      setSectionDrafts((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, order: Number(e.target.value) } : s))
                      )
                    }
                    className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Section Title</label>
                  <input
                    type="text"
                    value={sec.title}
                    onChange={(e) =>
                      setSectionDrafts((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s))
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Description</label>
                  <input
                    type="text"
                    value={sec.description || ''}
                    onChange={(e) =>
                      setSectionDrafts((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, description: e.target.value } : s))
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                  />
                </div>
                <div className="md:col-span-3 flex items-center justify-between gap-2 pt-4">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={sec.visible}
                      onChange={(e) =>
                        setSectionDrafts((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, visible: e.target.checked } : s))
                        )
                      }
                    />
                    Visible
                  </label>
                  <button
                    type="button"
                    onClick={() => handleSaveSection(sec)}
                    className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                  >
                    Save
                  </button>
                </div>
              </div>

              {sec.key !== 'categories' && sec.key !== 'guides' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Override Featured Products (optional — leave unchecked for automatic filter)
                  </label>
                  <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto p-2 bg-white border border-slate-200 rounded-lg">
                    {products.slice(0, 16).map((p) => {
                      const selected = (sec.featuredProductIds || []).includes(p.id);
                      return (
                        <label key={p.id} className="inline-flex items-center gap-1 text-[11px] text-slate-700">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => {
                              const curr = sec.featuredProductIds || [];
                              const next = selected ? curr.filter((id) => id !== p.id) : [...curr, p.id];
                              setSectionDrafts((prev) =>
                                prev.map((s, i) => (i === idx ? { ...s, featuredProductIds: next } : s))
                              );
                            }}
                          />
                          <span className="truncate max-w-[160px]">{p.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Promotional Banners */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h3 className="font-display font-bold text-base text-slate-900">Promotional Banners</h3>
        <form onSubmit={handleCreateBanner} className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <input
            type="text"
            required
            value={bannerTitle}
            onChange={(e) => setBannerTitle(e.target.value)}
            placeholder="Banner headline"
            className="md:col-span-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          />
          <input
            type="text"
            value={bannerSubtitle}
            onChange={(e) => setBannerSubtitle(e.target.value)}
            placeholder="Subtitle (optional)"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          />
          <select
            value={bannerPlacement}
            onChange={(e) => setBannerPlacement(e.target.value as 'top' | 'mid' | 'deals')}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="top">Top Bar</option>
            <option value="mid">Mid Homepage</option>
            <option value="deals">Deals Page</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700"
          >
            Add Banner
          </button>
        </form>

        <div className="divide-y divide-slate-200">
          {banners.map((b) => (
            <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-sm text-slate-900">{b.title}</div>
                <div className="text-xs text-slate-500">
                  Placement: {b.placement} · CTA: {b.ctaText} ({b.ctaUrl})
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    await saveBanner({ ...b, active: !b.active });
                    onSuccess(`Banner ${!b.active ? 'activated' : 'paused'}.`);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md ${
                    b.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {b.active ? 'Active' : 'Inactive'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await removeBanner(b.id);
                    onSuccess('Banner removed.');
                  }}
                  className="text-xs text-red-600 font-semibold hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 3. Navigation Manager
export function NavigationManagerPanel({
  navItems,
  onSuccess,
  onError,
}: {
  navItems: NavItem[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [label, setLabel] = useState('');
  const [path, setPath] = useState('/products');
  const [order, setOrder] = useState(String(navItems.length + 1));
  const sorted = useMemo(() => [...navItems].sort((a, b) => a.order - b.order), [navItems]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveNavItem({ label, path, order: Number(order) || 1, visible: true });
      setLabel('');
      onSuccess('Navigation item added.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to add nav item.');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[160px]">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Menu Label</label>
          <input
            type="text"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Price Compare"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex-1 min-w-[160px]">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Path / Route</label>
          <input
            type="text"
            required
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="/compare"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
          />
        </div>
        <div className="w-24">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Order</label>
          <input
            type="number"
            value={order}
            onChange={(e) => setOrder(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <button type="submit" className="px-5 py-2.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700">
          Add Link
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
        {sorted.map((item) => (
          <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="font-mono-tabular text-xs text-slate-400 w-6">#{item.order}</span>
              <div>
                <div className="font-semibold text-sm text-slate-900">{item.label}</div>
                <div className="text-xs font-mono text-slate-500">{item.path}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await saveNavItem({ ...item, order: Math.max(1, item.order - 1) });
                  onSuccess('Updated order.');
                }}
                className="p-1.5 border border-slate-200 rounded text-slate-600 hover:bg-slate-50"
                title="Move earlier"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await saveNavItem({ ...item, order: item.order + 1 });
                  onSuccess('Updated order.');
                }}
                className="p-1.5 border border-slate-200 rounded text-slate-600 hover:bg-slate-50"
                title="Move later"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await saveNavItem({ ...item, visible: !item.visible });
                  onSuccess(`Menu item ${!item.visible ? 'shown' : 'hidden'}.`);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded-md ${
                  item.visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {item.visible ? 'Visible' : 'Hidden'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await removeNavItem(item.id);
                  onSuccess('Menu item removed.');
                }}
                className="text-xs text-red-600 font-semibold hover:underline"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 4. Affiliate Manager
export function AffiliateManagerPanel({
  platforms,
  products,
  categories = [],
  onSuccess,
  onError,
}: {
  platforms: AffiliatePlatform[];
  products: Product[];
  categories?: Category[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [domainInputs, setDomainInputs] = useState<Record<string, string>>(
    Object.fromEntries(platforms.map((p) => [p.id, p.approvedDomains.join(', ')]))
  );
  const [urlDrafts, setUrlDrafts] = useState<Record<string, { affiliateUrl: string; merchantName: string }>>(
    Object.fromEntries(products.map((p) => [p.id, { affiliateUrl: p.affiliateUrl, merchantName: p.merchantName }]))
  );

  // Quick Add Product by Affiliate Link state
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [fetchingNewLink, setFetchingNewLink] = useState(false);
  const [newLinkPreview, setNewLinkPreview] = useState<LinkMetadataPreview | null>(null);
  const [newLinkPrice, setNewLinkPrice] = useState('0');
  const [newLinkRegularPrice, setNewLinkRegularPrice] = useState('0');
  const [newLinkCategory, setNewLinkCategory] = useState(categories[0]?.name || 'Piso WiFi Equipment');
  const [publishingNewLink, setPublishingNewLink] = useState(false);

  // Per-row Link Preview state when editing existing product affiliate links
  const [rowPreviews, setRowPreviews] = useState<Record<string, LinkMetadataPreview>>({});
  const [rowFetching, setRowFetching] = useState<Record<string, boolean>>({});
  const [rowSaving, setRowSaving] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setUrlDrafts((prev) => {
      const next = { ...prev };
      for (const p of products) {
        if (!next[p.id]) {
          next[p.id] = { affiliateUrl: p.affiliateUrl, merchantName: p.merchantName };
        }
      }
      return next;
    });
  }, [products]);

  const handleFetchNewLink = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? newLinkUrl).trim();
    if (!target.startsWith('https://')) {
      onError('Affiliate link must start with https://');
      return;
    }
    setFetchingNewLink(true);
    try {
      const meta = await fetchLinkMetadata(target);
      setNewLinkPreview(meta);
      setNewLinkPrice(String(meta.discountedPrice || 0));
      setNewLinkRegularPrice(String(meta.regularPrice || meta.discountedPrice || 0));
      setNewLinkCategory(meta.category || categories[0]?.name || 'Piso WiFi Equipment');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to fetch preview for this link.');
    } finally {
      setFetchingNewLink(false);
    }
  };

  const handlePublishNewLink = async () => {
    if (!newLinkPreview) return;
    setPublishingNewLink(true);
    try {
      const disc = Number(newLinkPrice) || 0;
      const reg = Math.max(disc, Number(newLinkRegularPrice) || disc);
      const pct = reg > disc && reg > 0 ? Math.round(((reg - disc) / reg) * 100) : 0;

      await saveProduct({
        name: newLinkPreview.name,
        slug: slugify(`${newLinkPreview.name}-${Date.now().toString().slice(-4)}`),
        description: newLinkPreview.description,
        specifications: [{ label: 'Condition', value: 'Brand New' }],
        images: [newLinkPreview.image],
        category: newLinkCategory,
        subcategory: '',
        regularPrice: reg,
        discountedPrice: disc,
        discountPercentage: pct,
        merchantName: newLinkPreview.merchantName,
        affiliatePlatform: newLinkPreview.affiliatePlatform,
        affiliateUrl: newLinkUrl.trim(),
        originalUrl: newLinkPreview.resolvedUrl,
        ...(newLinkPreview.rating !== undefined ? { rating: newLinkPreview.rating } : {}),
        ...(newLinkPreview.reviewCount !== undefined ? { reviewCount: newLinkPreview.reviewCount } : {}),
        availability: 'in_stock',
        featured: false,
        trending: false,
        isDeal: pct > 0,
        published: true,
        clickCount: 0,
      });
      setNewLinkUrl('');
      setNewLinkPreview(null);
      setNewLinkPrice('0');
      setNewLinkRegularPrice('0');
      onSuccess(`Published "${newLinkPreview.name}" from affiliate link.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to publish product.');
    } finally {
      setPublishingNewLink(false);
    }
  };

  const handlePreviewRowLink = async (prodId: string, urlToCheck: string) => {
    const clean = urlToCheck.trim();
    if (!clean.startsWith('https://')) {
      onError('Affiliate link must start with https://');
      return;
    }
    setRowFetching((prev) => ({ ...prev, [prodId]: true }));
    try {
      const meta = await fetchLinkMetadata(clean);
      setRowPreviews((prev) => ({ ...prev, [prodId]: meta }));
      setUrlDrafts((prev) => ({
        ...prev,
        [prodId]: {
          affiliateUrl: clean,
          merchantName: meta.merchantName || prev[prodId]?.merchantName || '',
        },
      }));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to preview affiliate link.');
    } finally {
      setRowFetching((prev) => ({ ...prev, [prodId]: false }));
    }
  };

  return (
    <div className="space-y-8">
      {/* Add Product Directly From Affiliate Link */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-slate-950 text-white p-6 space-y-3">
          <div>
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Link2 className="w-4 h-4 text-blue-400" />
              <span>Add Product by Affiliate Link</span>
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Paste any affiliate link below — it automatically fetches and displays the product image, description, and price so you can publish without typing product details manually.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={newLinkUrl}
              onChange={(e) => setNewLinkUrl(e.target.value)}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData('text').trim();
                if (pasted.startsWith('https://')) {
                  setTimeout(() => handleFetchNewLink(pasted), 50);
                }
              }}
              placeholder="Paste https:// Shopee, Lazada, Amazon, or partner affiliate link..."
              className="flex-1 px-3.5 py-2.5 text-xs font-mono text-slate-900 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              disabled={fetchingNewLink}
              onClick={() => handleFetchNewLink()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              {fetchingNewLink ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>{fetchingNewLink ? 'Fetching...' : 'Fetch & Preview'}</span>
            </button>
          </div>
        </div>

        {newLinkPreview && (
          <div className="p-6 bg-slate-50 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Link Preview ({newLinkPreview.extractionMode === 'live-metadata' ? 'Live page metadata' : 'Parsed from link'})
              </span>
              <button
                type="button"
                onClick={() => setNewLinkPreview(null)}
                className="text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
            <div className="flex flex-col md:flex-row gap-5 bg-white border border-slate-200 rounded-xl p-4">
              <div className="w-full md:w-48 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                <img
                  src={resolveAssetSrc(newLinkPreview.image)}
                  alt={newLinkPreview.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-2.5">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold text-blue-700">{newLinkPreview.affiliatePlatform}</span>
                  <span className="mx-1.5">·</span>
                  <span>{newLinkPreview.merchantName}</span>
                  <span className="mx-1.5">·</span>
                  <span>{newLinkCategory}</span>
                </div>
                <h4 className="font-display font-bold text-base text-slate-900 leading-snug">
                  {newLinkPreview.name}
                </h4>
                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                  {newLinkPreview.description}
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <div className="font-mono-tabular text-lg font-bold text-slate-900">
                    ₱{(Number(newLinkPrice) || 0).toLocaleString()}
                  </div>
                  {newLinkPreview.rating !== undefined && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-700 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {newLinkPreview.rating} ({newLinkPreview.reviewCount || 0})
                    </span>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <span>Amount (₱):</span>
                      <input
                        type="number"
                        min="0"
                        value={newLinkPrice}
                        onChange={(e) => {
                          setNewLinkPrice(e.target.value);
                          if (Number(newLinkRegularPrice) === 0) setNewLinkRegularPrice(e.target.value);
                        }}
                        className="w-24 px-2 py-1 text-xs font-mono-tabular border border-slate-300 rounded"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <span>Category:</span>
                      <select
                        value={newLinkCategory}
                        onChange={(e) => setNewLinkCategory(e.target.value)}
                        className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                      >
                        {categories.length > 0 ? (
                          categories.map((c) => (
                            <option key={c.id} value={c.name}>{c.name}</option>
                          ))
                        ) : (
                          <option value={newLinkCategory}>{newLinkCategory}</option>
                        )}
                      </select>
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={publishingNewLink}
                    onClick={handlePublishNewLink}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
                  >
                    {publishingNewLink ? 'Publishing...' : 'Publish to Storefront'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Inline Affiliate Link Manager with Image, Description & Amount Preview */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="font-display font-bold text-base text-slate-900">Edit Affiliate Links & Live Preview</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Paste or edit an affiliate link below and preview its fetched image, description, and amount before saving. Public Buy Now buttons and /go/:productId redirects update immediately.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4">Product Preview (Image, Details & Amount)</th>
                <th className="py-3 px-4">Merchant</th>
                <th className="py-3 px-4">Affiliate URL (https://...)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {products.map((prod) => {
                const draft = urlDrafts[prod.id] || { affiliateUrl: prod.affiliateUrl, merchantName: prod.merchantName };
                const preview = rowPreviews[prod.id];
                const isFetching = Boolean(rowFetching[prod.id]);
                const isSaving = Boolean(rowSaving[prod.id]);
                return (
                  <React.Fragment key={prod.id}>
                    <tr className="align-top">
                      <td className="py-3.5 px-4 max-w-[300px]">
                        <div className="flex items-start gap-3">
                          <img
                            src={resolveAssetSrc(prod.images[0])}
                            alt={prod.name}
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{prod.name}</div>
                            <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{prod.description}</p>
                            <div className="font-mono-tabular font-bold text-slate-900 mt-1">
                              ₱{prod.discountedPrice.toLocaleString()}
                              <span className="ml-2 font-sans font-normal text-slate-500">{prod.affiliatePlatform}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <input
                          type="text"
                          value={draft.merchantName}
                          onChange={(e) =>
                            setUrlDrafts((prev) => ({
                              ...prev,
                              [prod.id]: { ...draft, merchantName: e.target.value },
                            }))
                          }
                          className="w-36 px-2.5 py-1.5 border border-slate-200 rounded"
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="url"
                            value={draft.affiliateUrl}
                            onChange={(e) =>
                              setUrlDrafts((prev) => ({
                                ...prev,
                                [prod.id]: { ...draft, affiliateUrl: e.target.value },
                              }))
                            }
                            onPaste={(e) => {
                              const pasted = e.clipboardData.getData('text').trim();
                              if (pasted.startsWith('https://')) {
                                setTimeout(() => handlePreviewRowLink(prod.id, pasted), 50);
                              }
                            }}
                            className="w-full min-w-[240px] px-2.5 py-1.5 font-mono border border-slate-200 rounded"
                          />
                          <button
                            type="button"
                            disabled={isFetching}
                            onClick={() => handlePreviewRowLink(prod.id, draft.affiliateUrl)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold rounded whitespace-nowrap"
                            title="Fetch & Preview Image, Description & Amount"
                          >
                            {isFetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                            <span>Preview</span>
                          </button>
                          <a
                            href={`#/go/${encodeURIComponent(prod.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-slate-400 hover:text-blue-600"
                            title="Test /go redirect"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={async () => {
                            setRowSaving((prev) => ({ ...prev, [prod.id]: true }));
                            try {
                              await saveProduct({
                                ...prod,
                                merchantName: draft.merchantName,
                                affiliateUrl: draft.affiliateUrl,
                              });
                              onSuccess(`Updated affiliate link for "${prod.name}".`);
                            } catch (err) {
                              onError(err instanceof Error ? err.message : 'Failed to update link.');
                            } finally {
                              setRowSaving((prev) => ({ ...prev, [prod.id]: false }));
                            }
                          }}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded"
                        >
                          {isSaving ? 'Saving...' : 'Update Link'}
                        </button>
                      </td>
                    </tr>
                    {preview && (
                      <tr className="bg-blue-50/50">
                        <td colSpan={4} className="p-4">
                          <div className="bg-white border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row gap-4 items-start">
                            <img
                              src={resolveAssetSrc(preview.image)}
                              alt={preview.name}
                              className="w-28 aspect-[4/3] rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
                              referrerPolicy="no-referrer"
                            />
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-blue-700 uppercase tracking-wide">
                                  Link Preview ({preview.extractionMode === 'live-metadata' ? 'Live page metadata' : 'Parsed from link'})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRowPreviews((prev) => {
                                      const copy = { ...prev };
                                      delete copy[prod.id];
                                      return copy;
                                    })
                                  }
                                  className="text-slate-400 hover:text-slate-700"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="font-display font-bold text-sm text-slate-900">{preview.name}</div>
                              <p className="text-xs text-slate-600 line-clamp-2">{preview.description}</p>
                              <div className="flex flex-wrap items-center gap-3 text-xs">
                                <span className="font-mono-tabular font-bold text-slate-900">
                                  Amount: ₱{(preview.discountedPrice || prod.discountedPrice).toLocaleString()}
                                </span>
                                <span className="text-slate-500">·</span>
                                <span className="text-slate-700 font-medium">{preview.affiliatePlatform}</span>
                                <span className="text-slate-500">·</span>
                                <span className="text-slate-600">{preview.merchantName}</span>
                              </div>
                            </div>
                            <div className="flex flex-col gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={async () => {
                                  setRowSaving((prev) => ({ ...prev, [prod.id]: true }));
                                  try {
                                    const nextDisc =
                                      preview.discountedPrice > 0 ? preview.discountedPrice : prod.discountedPrice;
                                    const nextReg =
                                      preview.regularPrice > 0 ? Math.max(nextDisc, preview.regularPrice) : Math.max(nextDisc, prod.regularPrice);
                                    const nextPct =
                                      nextReg > nextDisc && nextReg > 0
                                        ? Math.round(((nextReg - nextDisc) / nextReg) * 100)
                                        : 0;
                                    await saveProduct({
                                      ...prod,
                                      name: preview.name,
                                      description: preview.description,
                                      images: [preview.image],
                                      merchantName: preview.merchantName,
                                      affiliatePlatform: preview.affiliatePlatform,
                                      category: preview.category || prod.category,
                                      regularPrice: nextReg,
                                      discountedPrice: nextDisc,
                                      discountPercentage: nextPct,
                                      affiliateUrl: draft.affiliateUrl,
                                      originalUrl: preview.resolvedUrl,
                                    });
                                    setRowPreviews((prev) => {
                                      const copy = { ...prev };
                                      delete copy[prod.id];
                                      return copy;
                                    });
                                    onSuccess(`Updated link and synced preview details for "${preview.name}".`);
                                  } catch (err) {
                                    onError(err instanceof Error ? err.message : 'Failed to sync preview details.');
                                  } finally {
                                    setRowSaving((prev) => ({ ...prev, [prod.id]: false }));
                                  }
                                }}
                                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                              >
                                Save Link & Sync Details
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approved Redirect Domains */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-display font-bold text-base text-slate-900">Approved Affiliate Platforms & Redirect Domains</h3>
          <p className="text-xs text-slate-600 mt-1">
            The /go/:productId redirect endpoint validates outbound URLs strictly against these approved merchant domains.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {platforms.map((plat) => (
            <div key={plat.id} className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/50">
              <div className="flex items-center justify-between">
                <div className="font-display font-bold text-sm text-slate-900">{plat.name}</div>
                <span className="font-mono-tabular text-xs text-slate-600">{plat.clickCount} clicks</span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Approved Domains (comma-separated)
                </label>
                <input
                  type="text"
                  value={domainInputs[plat.id] ?? plat.approvedDomains.join(', ')}
                  onChange={(e) => setDomainInputs((prev) => ({ ...prev, [plat.id]: e.target.value }))}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Default: {plat.defaultMerchant || '—'}</span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const raw = domainInputs[plat.id] ?? plat.approvedDomains.join(', ');
                      const approvedDomains = raw.split(',').map((d) => d.trim()).filter(Boolean);
                      await saveAffiliatePlatform({ ...plat, approvedDomains });
                      onSuccess(`Updated approved domains for ${plat.name}.`);
                    } catch (err) {
                      onError(err instanceof Error ? err.message : 'Update failed.');
                    }
                  }}
                  className="px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg"
                >
                  Save Domains
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 5. Analytics Panel
export function AnalyticsPanel({
  products,
  clicks,
}: {
  products: Product[];
  clicks: ClickEvent[];
}) {
  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;
  const clicksToday = clicks.filter((c) => c.createdAt && now - new Date(c.createdAt).getTime() <= oneDay).length;
  const clicksWeek = clicks.filter((c) => c.createdAt && now - new Date(c.createdAt).getTime() <= 7 * oneDay).length;
  const clicksMonth = clicks.filter((c) => c.createdAt && now - new Date(c.createdAt).getTime() <= 30 * oneDay).length;
  const totalProductClicks = products.reduce((acc, p) => acc + (p.clickCount || 0), 0);

  const platformBreakdown = useMemo(() => {
    const counts: Record<string, number> = { Shopee: 0, Lazada: 0, Amazon: 0, Other: 0 };
    products.forEach((p) => {
      counts[p.affiliatePlatform] = (counts[p.affiliatePlatform] || 0) + (p.clickCount || 0);
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [products]);

  const categoryBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + (p.clickCount || 0);
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [products]);

  const topProducts = useMemo(
    () => [...products].sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0)).slice(0, 8),
    [products]
  );

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-blue-900">
        Note: Click metrics reflect outbound affiliate link referrals logged via /go/:productId and do not represent confirmed merchant orders or affiliate commissions.
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Clicks (24h Log)</div>
          <div className="font-mono-tabular text-2xl font-bold text-slate-900 mt-1">{clicksToday}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Weekly Clicks (7d)</div>
          <div className="font-mono-tabular text-2xl font-bold text-slate-900 mt-1">{clicksWeek}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Monthly Clicks (30d)</div>
          <div className="font-mono-tabular text-2xl font-bold text-slate-900 mt-1">{clicksMonth}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Total Product Clicks</div>
          <div className="font-mono-tabular text-2xl font-bold text-blue-700 mt-1">{totalProductClicks}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="font-display font-bold text-sm text-slate-900">Platform Comparison</h3>
          <div className="space-y-3">
            {platformBreakdown.map(([plat, count]) => {
              const pct = totalProductClicks > 0 ? Math.round((count / totalProductClicks) * 100) : 0;
              return (
                <div key={plat} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">{plat}</span>
                    <span className="font-mono-tabular text-slate-600">{count} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="font-display font-bold text-sm text-slate-900">Top Categories by Clicks</h3>
          <div className="space-y-2.5">
            {categoryBreakdown.map(([cat, count]) => (
              <div key={cat} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                <span className="font-medium text-slate-800">{cat}</span>
                <span className="font-mono-tabular font-semibold text-slate-900">{count} clicks</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="font-display font-bold text-sm text-slate-900">Top Performing Products</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Platform</th>
                <th className="py-2.5 px-4 text-right">Total Clicks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {topProducts.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{p.name}</td>
                  <td className="py-2.5 px-4 text-slate-600">{p.category}</td>
                  <td className="py-2.5 px-4 text-slate-700">{p.affiliatePlatform}</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular font-bold text-slate-900">{p.clickCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="font-display font-bold text-sm text-slate-900">Recent Click Events (Firestore Log)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4">Platform</th>
                <th className="py-2.5 px-4">Merchant</th>
                <th className="py-2.5 px-4">Source Page</th>
                <th className="py-2.5 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {clicks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No outbound clicks logged in Firestore yet. Click any Buy Now button to test /go/:productId tracking.
                  </td>
                </tr>
              ) : (
                clicks.slice(0, 30).map((clk) => (
                  <tr key={clk.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{clk.productName || clk.productId}</td>
                    <td className="py-2.5 px-4">{clk.platform}</td>
                    <td className="py-2.5 px-4 text-slate-600">{clk.merchantName}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">{clk.sourcePage || '/'}</td>
                    <td className="py-2.5 px-4 font-mono-tabular text-slate-500">
                      {clk.createdAt ? new Date(clk.createdAt).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// 6. Users, Admin Roles & Inbox
export function UsersAndInboxPanel({
  users,
  admins,
  messages,
  subscribers,
  onSuccess,
  onError,
}: {
  users: UserProfile[];
  admins: AdminRecord[];
  messages: ContactMessage[];
  subscribers: Array<{ id: string; email: string; source: string; createdAt?: string }>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [adminUid, setAdminUid] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminRole, setAdminRole] = useState<'admin' | 'editor'>('admin');

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveAdminRole(adminUid, adminEmail, adminRole, true);
      setAdminUid('');
      setAdminEmail('');
      onSuccess(`Granted ${adminRole} role to ${adminEmail}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to assign role.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Root Admin Banner & Grant Admin Access */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />
            <div>
              <div className="text-xs font-bold text-blue-950">Primary Root Super Admin</div>
              <div className="text-xs font-mono text-blue-800">{ROOT_ADMIN_EMAIL}</div>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
            Verified Root Admin Active
          </span>
        </div>

        <h3 className="font-display font-bold text-base text-slate-900">Authorize Additional Administrator</h3>
        <p className="text-xs text-slate-600">
          Admin permissions are strictly enforced via the Firestore /admins collection and verified email checks. Public users cannot assign themselves admin access.
        </p>
        <form onSubmit={handleGrantAdmin} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={adminUid}
            onChange={(e) => setAdminUid(e.target.value)}
            placeholder="Firebase User UID"
            className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
          />
          <input
            type="email"
            required
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="Verified Email Address"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
          <select
            value={adminRole}
            onChange={(e) => setAdminRole(e.target.value as 'admin' | 'editor')}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
          >
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
          </select>
          <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg">
            Authorize User
          </button>
        </form>

        {admins.length > 0 && (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {admins.map((a) => {
              const isRoot = a.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
              return (
                <div key={a.uid} className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{a.email}</span>
                    <span className="mx-2 text-slate-400">·</span>
                    <span className="font-mono text-slate-500">{a.uid}</span>
                    <span className="mx-2 text-slate-400">·</span>
                    <span className="uppercase font-semibold text-blue-700">
                      {isRoot ? 'ROOT SUPER ADMIN' : a.role}
                    </span>
                  </div>
                  {isRoot ? (
                    <span className="text-[11px] font-semibold text-emerald-700">Permanent Owner</span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await saveAdminRole(a.uid, a.email, a.role, !a.active);
                        onSuccess(`${a.active ? 'Suspended' : 'Reactivated'} admin access for ${a.email}.`);
                      }}
                      className={`px-3 py-1 rounded font-semibold ${
                        a.active ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {a.active ? 'Revoke Access' : 'Restore Access'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Registered Users */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="font-display font-bold text-base text-slate-900">Registered Accounts ({users.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Email</th>
                <th className="py-2.5 px-4">UID</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{u.email}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-500">{u.uid}</td>
                  <td className="py-2.5 px-4 capitalize">{u.role}</td>
                  <td className="py-2.5 px-4">
                    <span className={u.status === 'active' ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                      {u.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminUid(u.uid);
                        setAdminEmail(u.email);
                      }}
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      Select for Admin
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateUserAccountStatus(u.uid, u.status === 'active' ? 'suspended' : 'active', u.role);
                        onSuccess(`Updated user status for ${u.email}.`);
                      }}
                      className="text-slate-700 font-semibold hover:underline"
                    >
                      {u.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contact Messages & Subscribers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="font-display font-bold text-sm text-slate-900">Contact Inquiries ({messages.length})</h3>
          <div className="space-y-3 max-h-72 overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500">No messages submitted yet.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{m.subject}</span>
                    {m.status === 'new' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await markContactMessageReviewed(m.id);
                          onSuccess('Marked inquiry reviewed.');
                        }}
                        className="inline-flex items-center gap-1 text-blue-600 font-semibold"
                      >
                        <Check className="w-3 h-3" /> Mark Reviewed
                      </button>
                    ) : (
                      <span className="text-slate-400">Reviewed</span>
                    )}
                  </div>
                  <p className="text-slate-600">{m.message}</p>
                  <p className="text-slate-400">From: {m.name} ({m.email})</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="font-display font-bold text-sm text-slate-900">Newsletter Subscribers ({subscribers.length})</h3>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto text-xs">
            {subscribers.length === 0 ? (
              <p className="text-slate-500">No subscribers yet.</p>
            ) : (
              subscribers.map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between">
                  <span className="font-medium text-slate-800">{s.email}</span>
                  <span className="text-slate-400">{s.source || 'homepage'}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// 7. Website Settings Panel
export function SettingsPanel({
  siteSettings,
  onSuccess,
  onError,
}: {
  siteSettings: SiteSettings;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [form, setForm] = useState<SiteSettings>(siteSettings);
  const [saving, setSaving] = useState(false);

  const handleUpload = async (field: 'logoUrl' | 'faviconUrl', e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const url = await uploadImageToStorage(f, 'branding');
      setForm((prev) => ({ ...prev, [field]: url }));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteSettings(form);
      onSuccess('Website settings updated.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-bold text-base text-slate-900">Global Website Settings</h3>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Website Name</label>
          <input
            type="text"
            required
            value={form.siteName}
            onChange={(e) => setForm({ ...form, siteName: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline</label>
          <input
            type="text"
            required
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Email</label>
          <input
            type="email"
            required
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Currency Symbol</label>
          <input
            type="text"
            required
            value={form.currencySymbol}
            onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Currency Code</label>
          <input
            type="text"
            required
            value={form.currencyCode}
            onChange={(e) => setForm({ ...form, currencyCode: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="flex justify-between mb-1">
            <label className="text-xs font-semibold text-slate-700">Custom Logo URL (blank for SVG mark)</label>
            <label className="text-[11px] font-semibold text-blue-600 cursor-pointer inline-flex items-center gap-1">
              <Upload className="w-3 h-3" /> Upload
              <input type="file" accept="image/*" onChange={(e) => handleUpload('logoUrl', e)} className="hidden" />
            </label>
          </div>
          <input
            type="text"
            value={form.logoUrl || ''}
            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <div className="flex justify-between mb-1">
            <label className="text-xs font-semibold text-slate-700">Favicon URL</label>
            <label className="text-[11px] font-semibold text-blue-600 cursor-pointer inline-flex items-center gap-1">
              <Upload className="w-3 h-3" /> Upload
              <input type="file" accept="image/*" onChange={(e) => handleUpload('faviconUrl', e)} className="hidden" />
            </label>
          </div>
          <input
            type="text"
            value={form.faviconUrl || ''}
            onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Affiliate Disclosure Statement</label>
        <textarea
          rows={3}
          required
          value={form.affiliateDisclosure}
          onChange={(e) => setForm({ ...form, affiliateDisclosure: e.target.value })}
          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Default SEO Title</label>
          <input
            type="text"
            value={form.seoDefaultTitle || ''}
            onChange={(e) => setForm({ ...form, seoDefaultTitle: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Default SEO Description</label>
          <input
            type="text"
            value={form.seoDefaultDescription || ''}
            onChange={(e) => setForm({ ...form, seoDefaultDescription: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Footer About Text</label>
        <textarea
          rows={2}
          value={form.footerContent || ''}
          onChange={(e) => setForm({ ...form, footerContent: e.target.value })}
          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Facebook URL</label>
          <input
            type="url"
            value={form.facebookUrl || ''}
            onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">YouTube URL</label>
          <input
            type="url"
            value={form.youtubeUrl || ''}
            onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">TikTok URL</label>
          <input
            type="url"
            value={form.tiktokUrl || ''}
            onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>
    </form>
  );
}
