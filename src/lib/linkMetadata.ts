import { GENERATED_IMAGES } from '../data/seedDefaults';
import { auth } from './firebase';
import type { AffiliatePlatformName } from '../types/models';

export interface LinkMetadataPreview {
  url: string;
  resolvedUrl: string;
  name: string;
  description: string;
  image: string;
  regularPrice: number;
  discountedPrice: number;
  merchantName: string;
  affiliatePlatform: AffiliatePlatformName;
  category: string;
  rating?: number;
  reviewCount?: number;
  extractionMode: 'live-metadata' | 'url-parsed';
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower === '169.254.169.254'
  ) {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower)) {
    return true;
  }
  const match172 = /^172\.(\d+)\./.exec(lower);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }
  return false;
}

function detectPlatformFromHost(host: string): AffiliatePlatformName {
  const lower = host.toLowerCase();
  if (lower.includes('shopee') || lower.includes('shp.ee')) return 'Shopee';
  if (lower.includes('lazada')) return 'Lazada';
  if (lower.includes('amazon') || lower.includes('amzn.to')) return 'Amazon';
  return 'Other';
}

function inferCategoryAndImage(text: string): { category: string; fallbackImage: string } {
  const lower = text.toLowerCase();
  if (lower.includes('mikrotik') || lower.includes('rb750') || lower.includes('hap')) {
    return { category: 'MikroTik Equipment', fallbackImage: GENERATED_IMAGES.mikrotikRouter };
  }
  if (lower.includes('tp-link') || lower.includes('tplink') || lower.includes('omada') || lower.includes('eap')) {
    return { category: 'TP-Link Products', fallbackImage: GENERATED_IMAGES.networkGuide };
  }
  if (lower.includes('esp32') || lower.includes('arduino') || lower.includes('oled') || lower.includes('nodemcu')) {
    return { category: 'ESP32 and Arduino', fallbackImage: GENERATED_IMAGES.esp32Kit };
  }
  if (lower.includes('coin') || lower.includes('acceptor') || lower.includes('selector') || lower.includes('allan')) {
    return { category: 'Coin Acceptors', fallbackImage: GENERATED_IMAGES.coinAcceptor };
  }
  if (lower.includes('ups') || lower.includes('power supply') || lower.includes('12v')) {
    return { category: 'Power Supplies and UPS', fallbackImage: GENERATED_IMAGES.networkGuide };
  }
  if (lower.includes('router') || (lower.includes('wifi') && !lower.includes('piso'))) {
    return { category: 'Routers and WiFi Devices', fallbackImage: GENERATED_IMAGES.mikrotikRouter };
  }
  if (lower.includes('vendo') || lower.includes('piso')) {
    return { category: 'Piso WiFi Equipment', fallbackImage: GENERATED_IMAGES.pisoWifiVendo };
  }
  return { category: 'Piso WiFi Equipment', fallbackImage: GENERATED_IMAGES.heroShowcase };
}

function parseTitleFromUrl(parsed: URL): string {
  const pathParts = parsed.pathname.split('/').filter(Boolean);
  let rawSlug = pathParts[0] || '';
  if (rawSlug.toLowerCase() === 'products' && pathParts[1]) rawSlug = pathParts[1];
  if (rawSlug.toLowerCase() === 'dp' && pathParts[0]) rawSlug = pathParts[0];
  rawSlug = rawSlug.replace(/-i\.\d+\.\d+$/, '').replace(/\.html?$/i, '');
  const keyword = parsed.searchParams.get('keyword') || parsed.searchParams.get('q') || '';
  const candidate = rawSlug.length > 3 ? rawSlug : keyword;
  try {
    const cleaned = decodeURIComponent(candidate)
      .replace(/[-_+]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return '';
    return cleaned
      .split(' ')
      .map((w) => (w.length > 2 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
      .join(' ')
      .slice(0, 160);
  } catch {
    return '';
  }
}

function isGenericBotTitle(title: string): boolean {
  return (
    !title ||
    /just a moment|attention required|captcha|access denied|robot check|login|shopee philippines \| buy and sell/i.test(
      title
    )
  );
}

export async function extractAffiliateLinkMetadata(rawUrl: string): Promise<LinkMetadataPreview> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Administrator sign-in is required.');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Please enter a valid https:// affiliate URL.');
  }
  if (parsed.protocol !== 'https:' || !parsed.hostname || isPrivateOrLoopbackHost(parsed.hostname)) {
    throw new Error('Affiliate URL must use https:// and a valid public merchant domain.');
  }

  // 1. Optional backend metadata API check (safe: checks Content-Type before JSON parse so static hosting never crashes)
  if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
    try {
      const idToken = await user.getIdToken();
      const apiRes = await fetch('/api/fetch-link-metadata', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ url: parsed.toString() }),
      });
      const contentType = apiRes.headers.get('content-type') || '';
      if (apiRes.ok && contentType.includes('application/json')) {
        return (await apiRes.json()) as LinkMetadataPreview;
      }
    } catch {
      // Static build or offline: proceed smoothly to client-side metadata lookup
    }
  }

  const platform = detectPlatformFromHost(parsed.hostname);
  const urlDerivedTitle = parseTitleFromUrl(parsed);

  // 2. Client-side CORS-friendly OpenGraph metadata lookup (works purely from static HTML!)
  let ogTitle = '';
  let ogDesc = '';
  let ogImage = '';
  let ogPublisher = '';
  let resolvedUrl = parsed.toString();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    try {
      const microRes = await fetch(
        `https://api.microlink.io/?url=${encodeURIComponent(parsed.toString())}`,
        { signal: controller.signal }
      );
      if (microRes.ok) {
        const json = (await microRes.json()) as {
          status?: string;
          data?: {
            title?: string;
            description?: string;
            publisher?: string;
            url?: string;
            image?: { url?: string };
          };
        };
        if (json.status === 'success' && json.data) {
          ogTitle = (json.data.title || '').trim();
          ogDesc = (json.data.description || '').trim();
          ogPublisher = (json.data.publisher || '').trim();
          if (json.data.url && json.data.url.startsWith('https://')) {
            resolvedUrl = json.data.url;
          }
          if (json.data.image?.url && json.data.image.url.startsWith('https://')) {
            ogImage = json.data.image.url;
          }
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Clean URL-parsed fallback if CORS service is offline or rate-limited
  }

  const liveExtracted = !isGenericBotTitle(ogTitle);
  const bestTitle = (liveExtracted ? ogTitle : '') || urlDerivedTitle || `${platform} Hardware Deal`;
  const { category, fallbackImage } = inferCategoryAndImage(`${bestTitle} ${parsed.pathname}`);
  const bestDescription =
    (ogDesc && ogDesc.length > 15 && !isGenericBotTitle(ogDesc) ? ogDesc : '') ||
    `Verified ${platform} listing for ${bestTitle}. Check current PHP (₱) price, vouchers, and seller stock directly on ${platform}.`;

  const defaultMerchants: Record<AffiliatePlatformName, string> = {
    Shopee: 'Shopee Verified Seller PH',
    Lazada: 'LazMall Official Store PH',
    Amazon: 'Amazon Merchant',
    Other: ogPublisher || parsed.hostname,
  };

  return {
    url: rawUrl.trim(),
    resolvedUrl,
    name: bestTitle.slice(0, 180),
    description: bestDescription.slice(0, 2000),
    image: ogImage || fallbackImage,
    regularPrice: 0,
    discountedPrice: 0,
    merchantName: (ogPublisher || defaultMerchants[platform]).slice(0, 120),
    affiliatePlatform: platform,
    category,
    extractionMode: liveExtracted ? 'live-metadata' : 'url-parsed',
  };
}
