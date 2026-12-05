import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

interface FirestoreDocResponse {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

const DEFAULT_APPROVED_DOMAINS = [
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

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

function getFirestoreBaseUrl(cfg: FirebaseAppletConfig): string {
  const dbId = cfg.firestoreDatabaseId && cfg.firestoreDatabaseId.trim() !== ''
    ? cfg.firestoreDatabaseId
    : '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents`;
}

function getStringField(fields: Record<string, FirestoreValue> | undefined, key: string): string {
  return fields?.[key]?.stringValue ?? '';
}

function getBoolField(fields: Record<string, FirestoreValue> | undefined, key: string): boolean {
  return fields?.[key]?.booleanValue === true;
}

function getStringArrayField(fields: Record<string, FirestoreValue> | undefined, key: string): string[] {
  const vals = fields?.[key]?.arrayValue?.values ?? [];
  return vals.map((v) => v.stringValue ?? '').filter(Boolean);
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

function validateAffiliateDestination(rawUrl: string, approvedDomains: string[]): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || isPrivateOrLoopbackHost(host)) {
      return null;
    }
    const isAllowed = approvedDomains.some((domain) => {
      const cleanDomain = domain.toLowerCase().trim().replace(/^\.+/, '');
      if (!cleanDomain) return false;
      return host === cleanDomain || host.endsWith(`.${cleanDomain}`);
    });
    return isAllowed ? parsed : null;
  } catch {
    return null;
  }
}

async function fetchApprovedDomains(cfg: FirebaseAppletConfig): Promise<string[]> {
  const domains = new Set<string>(DEFAULT_APPROVED_DOMAINS);
  try {
    const baseUrl = getFirestoreBaseUrl(cfg);
    const res = await fetch(`${baseUrl}:runQuery?key=${encodeURIComponent(cfg.apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'affiliatePlatforms' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'active' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 25,
        },
      }),
    });
    if (res.ok) {
      const rows = (await res.json()) as Array<{ document?: FirestoreDocResponse }>;
      for (const row of rows) {
        for (const d of getStringArrayField(row.document?.fields, 'approvedDomains')) {
          domains.add(d.toLowerCase().trim());
        }
      }
    }
  } catch {
    // Fall back to default allowlist if Firestore query fails
  }
  return Array.from(domains);
}

async function recordClickViaRest(
  cfg: FirebaseAppletConfig,
  productId: string,
  productName: string,
  category: string,
  platform: string,
  merchantName: string,
  referrer: string,
  sourcePage: string
): Promise<void> {
  const dbId = cfg.firestoreDatabaseId && cfg.firestoreDatabaseId.trim() !== ''
    ? cfg.firestoreDatabaseId
    : '(default)';
  const docRoot = `projects/${cfg.projectId}/databases/${dbId}/documents`;
  const clickId = `clk_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const baseUrl = getFirestoreBaseUrl(cfg);

  const safePlatform = ['Shopee', 'Lazada', 'Amazon', 'Other'].includes(platform) ? platform : 'Other';

  await fetch(`${baseUrl}:commit?key=${encodeURIComponent(cfg.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${docRoot}/clicks/${clickId}`,
            fields: {
              productId: { stringValue: productId.slice(0, 128) },
              productName: { stringValue: productName.slice(0, 180) },
              category: { stringValue: category.slice(0, 100) },
              platform: { stringValue: safePlatform },
              merchantName: { stringValue: (merchantName || 'Verified Merchant').slice(0, 120) },
              referrer: { stringValue: referrer.slice(0, 500) },
              sourcePage: { stringValue: sourcePage.slice(0, 300) },
            },
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: false },
        },
        {
          transform: {
            document: `${docRoot}/products/${productId}`,
            fieldTransforms: [
              { fieldPath: 'clickCount', increment: { integerValue: '1' } },
            ],
          },
        },
      ],
    }),
  });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getBaseUrl(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL.startsWith('http')) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

interface ExtractedLinkMetadata {
  url: string;
  resolvedUrl: string;
  name: string;
  description: string;
  image: string;
  regularPrice: number;
  discountedPrice: number;
  merchantName: string;
  affiliatePlatform: 'Shopee' | 'Lazada' | 'Amazon' | 'Other';
  category: string;
  rating?: number;
  reviewCount?: number;
  extractionMode: 'live-metadata' | 'url-parsed';
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function detectPlatformFromHost(host: string): 'Shopee' | 'Lazada' | 'Amazon' | 'Other' {
  const lower = host.toLowerCase();
  if (lower.includes('shopee') || lower.includes('shp.ee')) return 'Shopee';
  if (lower.includes('lazada')) return 'Lazada';
  if (lower.includes('amazon') || lower.includes('amzn.to')) return 'Amazon';
  return 'Other';
}

function inferCategoryAndImage(text: string): { category: string; fallbackImage: string } {
  const lower = text.toLowerCase();
  if (lower.includes('mikrotik') || lower.includes('rb750') || lower.includes('hap')) {
    return { category: 'MikroTik Equipment', fallbackImage: '/src/assets/images/product_mikrotik_router_1796485523753.jpg' };
  }
  if (lower.includes('tp-link') || lower.includes('tplink') || lower.includes('omada') || lower.includes('eap')) {
    return { category: 'TP-Link Products', fallbackImage: '/src/assets/images/guide_network_setup_1796485525047.jpg' };
  }
  if (lower.includes('esp32') || lower.includes('arduino') || lower.includes('oled') || lower.includes('nodemcu')) {
    return { category: 'ESP32 and Arduino', fallbackImage: '/src/assets/images/product_esp32_kit_1796485524173.jpg' };
  }
  if (lower.includes('coin') || lower.includes('acceptor') || lower.includes('selector') || lower.includes('allan')) {
    return { category: 'Coin Acceptors', fallbackImage: '/src/assets/images/product_coin_acceptor_1796485524797.jpg' };
  }
  if (lower.includes('ups') || lower.includes('power supply') || lower.includes('12v')) {
    return { category: 'Power Supplies and UPS', fallbackImage: '/src/assets/images/guide_network_setup_1796485525047.jpg' };
  }
  if (lower.includes('router') || lower.includes('wifi') && !lower.includes('piso')) {
    return { category: 'Routers and WiFi Devices', fallbackImage: '/src/assets/images/product_mikrotik_router_1796485523753.jpg' };
  }
  if (lower.includes('vendo') || lower.includes('piso')) {
    return { category: 'Piso WiFi Equipment', fallbackImage: '/src/assets/images/product_pisowifi_vendo_1796485525538.jpg' };
  }
  return { category: 'Piso WiFi Equipment', fallbackImage: '/src/assets/images/hero_pisowifi_showcase_1796485523487.jpg' };
}

function parseTitleFromUrl(parsed: URL): string {
  const pathParts = parsed.pathname.split('/').filter(Boolean);
  let rawSlug = pathParts[0] || '';
  if (rawSlug.toLowerCase() === 'products' && pathParts[1]) rawSlug = pathParts[1];
  if (rawSlug.toLowerCase() === 'dp' && pathParts[0]) rawSlug = pathParts[0];
  // Shopee URLs often end with -i.<shopId>.<itemId>
  rawSlug = rawSlug.replace(/-i\.\d+\.\d+$/, '').replace(/\.html?$/i, '');
  const keyword = parsed.searchParams.get('keyword') || parsed.searchParams.get('q') || '';
  const candidate = rawSlug.length > 3 ? rawSlug : keyword;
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
}

function extractMetaContent(html: string, attrName: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(`<meta[^>]+${attrName}=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${escaped}["']`, 'i');
  const m = re1.exec(html) || re2.exec(html);
  return m?.[1] ? decodeHtmlEntities(m[1]) : '';
}

function extractJsonLdProduct(html: string): Partial<ExtractedLinkMetadata> {
  const matches = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of matches) {
    try {
      const json = JSON.parse(m[1].trim()) as Record<string, unknown> | Array<Record<string, unknown>>;
      const items = Array.isArray(json) ? json : [json];
      for (const item of items) {
        if (item['@type'] === 'Product' || (Array.isArray(item['@type']) && item['@type'].includes('Product'))) {
          const imgField = item.image;
          const image = Array.isArray(imgField)
            ? String(imgField[0] || '')
            : typeof imgField === 'string'
              ? imgField
              : '';
          const offersRaw = item.offers;
          const offer = Array.isArray(offersRaw)
            ? (offersRaw[0] as Record<string, unknown> | undefined)
            : (offersRaw as Record<string, unknown> | undefined);
          const priceVal = Number(offer?.price ?? offer?.lowPrice ?? 0) || 0;
          const agg = item.aggregateRating as Record<string, unknown> | undefined;
          const brandObj = item.brand as Record<string, unknown> | string | undefined;
          const merchantName =
            typeof brandObj === 'string'
              ? brandObj
              : typeof brandObj?.name === 'string'
                ? brandObj.name
                : '';

          return {
            name: typeof item.name === 'string' ? decodeHtmlEntities(item.name) : '',
            description: typeof item.description === 'string' ? decodeHtmlEntities(item.description) : '',
            image: image.startsWith('https://') ? image : '',
            discountedPrice: priceVal,
            regularPrice: priceVal,
            merchantName,
            rating: agg?.ratingValue ? Number(agg.ratingValue) : undefined,
            reviewCount: agg?.reviewCount ? Number(agg.reviewCount) : undefined,
          };
        }
      }
    } catch {
      // Ignore malformed JSON-LD block
    }
  }
  return {};
}

async function verifyAdminBearer(
  cfg: FirebaseAppletConfig,
  authHeader: string | undefined
): Promise<{ uid: string; email: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email || user.emailVerified !== true) return null;

    if (user.email.toLowerCase() === 'wifasthub@gmail.com') {
      return { uid: user.localId, email: user.email };
    }

    const baseUrl = getFirestoreBaseUrl(cfg);
    const adminDocRes = await fetch(
      `${baseUrl}/admins/${encodeURIComponent(user.localId)}?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        headers: { Authorization: `Bearer ${idToken}` },
      }
    );
    if (!adminDocRes.ok) return null;
    const adminDoc = (await adminDocRes.json()) as FirestoreDocResponse;
    if (getBoolField(adminDoc.fields, 'active')) {
      return { uid: user.localId, email: user.email };
    }
    return null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '100kb' }));
  const firebaseConfig = loadFirebaseConfig();

  // Admin Link Metadata Fetcher & Live Preview Endpoint
  app.post('/api/fetch-link-metadata', async (req: Request, res: Response) => {
    const adminUser = await verifyAdminBearer(firebaseConfig, req.get('authorization'));
    if (!adminUser) {
      res.status(401).json({ error: 'Verified administrator sign-in is required.' });
      return;
    }

    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const approvedDomains = await fetchApprovedDomains(firebaseConfig);
    const initialValidated = validateAffiliateDestination(rawUrl, approvedDomains);

    if (!initialValidated) {
      res.status(400).json({
        error: 'Please enter a valid https:// URL from an approved merchant domain (e.g. shopee.ph, lazada.com.ph, amazon.com).',
      });
      return;
    }

    let currentUrl = initialValidated;
    let html = '';
    let liveExtracted = false;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    try {
      for (let hop = 0; hop < 3; hop++) {
        const pageRes = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; PisoWiFiHubBot/1.0)',
            Accept: 'text/html,application/xhtml+xml',
          },
        });

        if (pageRes.status >= 300 && pageRes.status < 400) {
          const loc = pageRes.headers.get('location');
          if (!loc) break;
          const nextUrl = new URL(loc, currentUrl);
          if (nextUrl.protocol !== 'https:' || isPrivateOrLoopbackHost(nextUrl.hostname)) {
            break;
          }
          currentUrl = nextUrl;
          continue;
        }

        if (pageRes.ok) {
          const text = await pageRes.text();
          html = text.slice(0, 800_000);
        }
        break;
      }
    } catch {
      // Fall back cleanly to URL intelligence if merchant blocks automated fetch
    } finally {
      clearTimeout(timeout);
    }

    const platform = detectPlatformFromHost(currentUrl.hostname);
    const jsonLd = html ? extractJsonLdProduct(html) : {};
    const ogTitle = html ? extractMetaContent(html, 'property', 'og:title') : '';
    const ogDesc = html ? extractMetaContent(html, 'property', 'og:description') : '';
    const ogImg = html ? extractMetaContent(html, 'property', 'og:image') : '';
    const ogPrice = html ? extractMetaContent(html, 'property', 'product:price:amount') : '';
    const ogSite = html ? extractMetaContent(html, 'property', 'og:site_name') : '';
    const metaDesc = html ? extractMetaContent(html, 'name', 'description') : '';
    const titleTagMatch = html ? /<title[^>]*>([^<]+)<\/title>/i.exec(html) : null;
    const htmlTitle = titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]) : '';

    // Filter out anti-bot / generic login titles
    const isGenericBotTitle = (t: string) =>
      !t ||
      /just a moment|attention required|captcha|access denied|robot check|login|shopee philippines \| buy and sell/i.test(t);

    const urlDerivedTitle = parseTitleFromUrl(currentUrl);
    const bestTitle =
      (!isGenericBotTitle(jsonLd.name || '') && jsonLd.name) ||
      (!isGenericBotTitle(ogTitle) && ogTitle) ||
      (!isGenericBotTitle(htmlTitle) && htmlTitle) ||
      urlDerivedTitle ||
      `${platform} Hardware Deal`;

    const bestDescription =
      (jsonLd.description && jsonLd.description.length > 15 ? jsonLd.description : '') ||
      (ogDesc && ogDesc.length > 15 ? ogDesc : '') ||
      (metaDesc && metaDesc.length > 15 ? metaDesc : '') ||
      `Verified ${platform} listing for ${bestTitle}. Check current PHP (₱) price, vouchers, and seller stock directly on ${platform}.`;

    const rawPrice = Number(jsonLd.discountedPrice || ogPrice || 0) || 0;
    const { category, fallbackImage } = inferCategoryAndImage(`${bestTitle} ${currentUrl.pathname}`);

    const candidateImage =
      (jsonLd.image && jsonLd.image.startsWith('https://') ? jsonLd.image : '') ||
      (ogImg && ogImg.startsWith('https://') ? ogImg : '') ||
      fallbackImage;

    if (!isGenericBotTitle(jsonLd.name || '') || !isGenericBotTitle(ogTitle)) {
      liveExtracted = true;
    }

    const defaultMerchants: Record<string, string> = {
      Shopee: 'Shopee Verified Seller PH',
      Lazada: 'LazMall Official Store PH',
      Amazon: 'Amazon Merchant',
      Other: ogSite || currentUrl.hostname,
    };

    const result: ExtractedLinkMetadata = {
      url: rawUrl,
      resolvedUrl: currentUrl.toString(),
      name: bestTitle.slice(0, 180),
      description: bestDescription.slice(0, 2000),
      image: candidateImage,
      regularPrice: rawPrice > 0 ? Math.round(rawPrice * 1.15) : 0,
      discountedPrice: rawPrice > 0 ? Math.round(rawPrice) : 0,
      merchantName: (jsonLd.merchantName || ogSite || defaultMerchants[platform]).slice(0, 120),
      affiliatePlatform: platform,
      category,
      ...(jsonLd.rating ? { rating: jsonLd.rating } : {}),
      ...(jsonLd.reviewCount ? { reviewCount: jsonLd.reviewCount } : {}),
      extractionMode: liveExtracted ? 'live-metadata' : 'url-parsed',
    };

    res.json(result);
  });

  // Affiliate Click Redirect Endpoint: /go/:productId
  app.get('/go/:productId', async (req: Request, res: Response) => {
    const rawId = String(req.params.productId || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(rawId)) {
      res.status(400).send('Invalid product identifier.');
      return;
    }

    try {
      const baseUrl = getFirestoreBaseUrl(firebaseConfig);
      const docRes = await fetch(
        `${baseUrl}/products/${encodeURIComponent(rawId)}?key=${encodeURIComponent(firebaseConfig.apiKey)}`
      );

      if (!docRes.ok) {
        res.redirect(302, '/products?notice=deal-unavailable');
        return;
      }

      const productDoc = (await docRes.json()) as FirestoreDocResponse;
      const fields = productDoc.fields;
      if (!fields || !getBoolField(fields, 'published')) {
        res.redirect(302, '/products?notice=deal-unavailable');
        return;
      }

      const affiliateUrl = getStringField(fields, 'affiliateUrl');
      const approvedDomains = await fetchApprovedDomains(firebaseConfig);
      const validatedUrl = validateAffiliateDestination(affiliateUrl, approvedDomains);

      if (!validatedUrl) {
        res.status(403).send('Destination domain is not on the approved merchant allowlist.');
        return;
      }

      const productName = getStringField(fields, 'name');
      const category = getStringField(fields, 'category');
      const platform = getStringField(fields, 'affiliatePlatform') || 'Other';
      const merchantName = getStringField(fields, 'merchantName') || 'Merchant';
      const referrer = String(req.get('referer') || '');
      const sourcePage = typeof req.query.src === 'string' ? req.query.src : referrer;

      // Record click asynchronously before redirect (fast timeout guard)
      await Promise.race([
        recordClickViaRest(
          firebaseConfig,
          rawId,
          productName,
          category,
          platform,
          merchantName,
          referrer,
          sourcePage
        ).catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ]);

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.redirect(302, validatedUrl.toString());
    } catch {
      res.redirect(302, '/products');
    }
  });

  // Robots.txt for SEO
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const body = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /go/',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n');
    res.type('text/plain').send(body);
  });

  // Dynamic XML Sitemap
  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const staticRoutes = [
      '/',
      '/products',
      '/categories',
      '/deals',
      '/trending',
      '/featured',
      '/compare',
      '/reviews',
      '/guides',
      '/blog',
      '/about',
      '/contact',
      '/privacy',
      '/terms',
      '/affiliate-disclosure',
    ];

    const dynamicPaths: string[] = [];
    try {
      const firestoreUrl = getFirestoreBaseUrl(firebaseConfig);
      const [productsRes, articlesRes] = await Promise.all([
        fetch(`${firestoreUrl}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'products' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'published' },
                  op: 'EQUAL',
                  value: { booleanValue: true },
                },
              },
              limit: 200,
            },
          }),
        }),
        fetch(`${firestoreUrl}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'articles' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'published' },
                  op: 'EQUAL',
                  value: { booleanValue: true },
                },
              },
              limit: 100,
            },
          }),
        }),
      ]);

      if (productsRes.ok) {
        const rows = (await productsRes.json()) as Array<{ document?: FirestoreDocResponse }>;
        for (const row of rows) {
          const slug = getStringField(row.document?.fields, 'slug');
          if (slug) dynamicPaths.push(`/product/${encodeURIComponent(slug)}`);
        }
      }
      if (articlesRes.ok) {
        const rows = (await articlesRes.json()) as Array<{ document?: FirestoreDocResponse }>;
        for (const row of rows) {
          const slug = getStringField(row.document?.fields, 'slug');
          if (slug) dynamicPaths.push(`/blog/${encodeURIComponent(slug)}`);
        }
      }
    } catch {
      // Serve static routes if Firestore is unavailable
    }

    const allUrls = [...staticRoutes, ...dynamicPaths];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls
      .map((routePath) => `  <url><loc>${escapeXml(`${baseUrl}${routePath}`)}</loc><changefreq>daily</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PisoWiFiHub PH server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
