import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ExternalLink, ShieldAlert } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { db, isApprovedAffiliateUrl } from '../lib/firebase';
import { recordAffiliateClickClient } from '../lib/firestoreService';
import type { Product } from '../types/models';

const FALLBACK_DOMAINS = [
  'shopee.ph',
  's.shopee.ph',
  'shp.ee',
  'lazada.com.ph',
  's.lazada.com.ph',
  'c.lazada.com.ph',
  'invol.co',
  'amazon.com',
  'amzn.to',
  'mikrotik.com',
  'tp-link.com',
];

export function RedirectPage() {
  const { productId } = useParams<{ productId: string }>();
  const [searchParams] = useSearchParams();
  const { products, affiliatePlatforms } = useStore();
  const [status, setStatus] = useState<'loading' | 'redirecting' | 'error'>('loading');
  const [targetUrl, setTargetUrl] = useState<string>('');
  const [productName, setProductName] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    let active = true;
    async function resolveAndGo() {
      if (!productId || !/^[a-zA-Z0-9_-]{1,128}$/.test(productId)) {
        setStatus('error');
        setErrorMsg('Invalid product link identifier.');
        return;
      }

      const approvedDomains = new Set<string>(FALLBACK_DOMAINS);
      affiliatePlatforms.forEach((p) => {
        if (p.active) {
          p.approvedDomains.forEach((d) => approvedDomains.add(d.toLowerCase()));
        }
      });

      let product: Product | undefined;
      try {
        const snap = await getDoc(doc(db, 'products', productId));
        if (snap.exists() && snap.data().published === true) {
          product = { id: snap.id, ...(snap.data() as Omit<Product, 'id'>), fromFirestore: true };
        }
      } catch {
        // Fallback to store cache
      }

      if (!product) {
        product = products.find((p) => p.id === productId && p.published);
      }

      if (!product) {
        if (active) {
          setStatus('error');
          setErrorMsg('This product deal is currently unavailable or unpublished.');
        }
        return;
      }

      if (!isApprovedAffiliateUrl(product.affiliateUrl, Array.from(approvedDomains))) {
        if (active) {
          setStatus('error');
          setErrorMsg('Destination URL failed merchant domain safety validation.');
        }
        return;
      }

      const src = searchParams.get('src') || '/';
      const platformDoc = affiliatePlatforms.find(
        (pl) => pl.name.toLowerCase() === product!.affiliatePlatform.toLowerCase()
      );
      await recordAffiliateClickClient(product, src, platformDoc?.id);

      if (active) {
        setProductName(product.name);
        setTargetUrl(product.affiliateUrl);
        setStatus('redirecting');
        window.location.replace(product.affiliateUrl);
      }
    }

    resolveAndGo();
    return () => {
      active = false;
    };
  }, [productId, products, affiliatePlatforms, searchParams]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        {status === 'loading' && (
          <>
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <h1 className="font-display text-lg font-bold text-slate-900">Verifying Merchant Deal...</h1>
            <p className="text-sm text-slate-600">Checking latest affiliate destination and stock availability.</p>
          </>
        )}

        {status === 'redirecting' && (
          <>
            <h1 className="font-display text-lg font-bold text-slate-900">Redirecting to Store</h1>
            <p className="text-sm text-slate-600">Opening verified listing for {productName}.</p>
            <a
              href={targetUrl}
              rel="noopener noreferrer sponsored"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700"
            >
              <span>Continue to Merchant</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </>
        )}

        {status === 'error' && (
          <>
            <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto" />
            <h1 className="font-display text-lg font-bold text-slate-900">Deal Link Unavailable</h1>
            <p className="text-sm text-slate-600">{errorMsg}</p>
            <Link
              to="/products"
              className="inline-flex px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg"
            >
              Browse Active Deals
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
