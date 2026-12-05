import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';

export function CategoriesPage() {
  const { categories, products, siteSettings } = useStore();
  const activeCategories = categories.filter((c) => c.active).sort((a, b) => a.order - b.order);

  return (
    <PublicLayout>
      <SeoHead
        title={`Categories | ${siteSettings.siteName}`}
        description="Browse Piso WiFi equipment, MikroTik and TP-Link routers, ESP32 kits, coin acceptors, and affordable tech categories."
      />

      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <nav className="text-xs text-slate-500 mb-2">
            <Link to="/" className="hover:text-slate-900">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-slate-900 font-medium">Categories</span>
          </nav>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            All Hardware & Tech Categories
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Explore curated Philippine deals across {activeCategories.length} specialized networking, Piso WiFi, and electronics categories.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeCategories.map((cat) => {
            const count = products.filter(
              (p) => p.published && p.category.toLowerCase() === cat.name.toLowerCase()
            ).length;

            return (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.name)}`}
                className="group bg-white border border-slate-200 hover:border-blue-400 rounded-xl p-6 flex flex-col justify-between transition-all hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="w-11 h-11 rounded-lg bg-slate-900 text-white group-hover:bg-blue-600 transition-colors flex items-center justify-center">
                      <CategoryIcon name={cat.iconName} className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {count} {count === 1 ? 'listing' : 'listings'}
                    </span>
                  </div>
                  <h2 className="font-display font-bold text-lg text-slate-900 group-hover:text-blue-700 mb-1.5">
                    {cat.name}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {cat.description || `Browse verified deals in ${cat.name}.`}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600">
                  <span>Browse {cat.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}
