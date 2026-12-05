import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AffiliatePlatformName,
  ClickEvent,
  VisitorDeviceType,
  VisitorSession,
  VisitorSessionStatus,
} from '../types/models';

const SESSION_ID_KEY = 'pisowifi_visitor_sid';
const SESSION_CREATED_KEY = 'pisowifi_visitor_created';

function tsToIso(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function generateSessionId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 24)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  return `vis_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function getOrCreateVisitorSessionId(): { sessionId: string; alreadyCreated: boolean } {
  if (typeof window === 'undefined') {
    return { sessionId: generateSessionId(), alreadyCreated: false };
  }
  try {
    let sid = window.sessionStorage.getItem(SESSION_ID_KEY) || '';
    let created = window.sessionStorage.getItem(SESSION_CREATED_KEY) === '1';
    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(sid)) {
      sid = generateSessionId();
      created = false;
      window.sessionStorage.setItem(SESSION_ID_KEY, sid);
      window.sessionStorage.removeItem(SESSION_CREATED_KEY);
    }
    return { sessionId: sid, alreadyCreated: created };
  } catch {
    return { sessionId: generateSessionId(), alreadyCreated: false };
  }
}

function markSessionCreated(sessionId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    window.sessionStorage.setItem(SESSION_CREATED_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

function resetSessionCreated(): string {
  const fresh = generateSessionId();
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(SESSION_ID_KEY, fresh);
      window.sessionStorage.removeItem(SESSION_CREATED_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return fresh;
}

export function detectDeviceType(): VisitorDeviceType {
  if (typeof window === 'undefined') return 'Desktop';
  const width = window.innerWidth;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  if (/ipad|tablet/.test(ua) || (width >= 640 && width < 1024 && 'ontouchstart' in window)) {
    return 'Tablet';
  }
  if (/mobi|android|iphone|ipod/.test(ua) || width < 640) {
    return 'Mobile';
  }
  return 'Desktop';
}

export function getScreenLabel(): string {
  if (typeof window === 'undefined') return '1280x720';
  return `${window.innerWidth}x${window.innerHeight}`.slice(0, 40);
}

export function getReferrerHost(): string {
  if (typeof document === 'undefined' || !document.referrer) return 'Direct';
  try {
    const refUrl = new URL(document.referrer);
    if (typeof window !== 'undefined' && refUrl.hostname === window.location.hostname) {
      return 'Direct';
    }
    return refUrl.hostname.slice(0, 120) || 'Direct';
  } catch {
    return 'Direct';
  }
}

export function sanitizeRoutePath(pathname: string, search = ''): string {
  const clean = `${pathname || '/'}${search || ''}`.trim();
  return (clean || '/').slice(0, 200);
}

export function getReadablePageTitle(pathname: string): string {
  if (typeof document !== 'undefined' && document.title) {
    const cleaned = document.title.split('|')[0]?.trim();
    if (cleaned && cleaned.length >= 2) {
      return cleaned.slice(0, 160);
    }
  }
  if (pathname === '/' || pathname === '') return 'Homepage';
  return pathname.replace(/^\//, '').slice(0, 160) || 'Storefront';
}

export async function recordVisitorPageView(pathname: string, search: string): Promise<string> {
  const { sessionId, alreadyCreated } = getOrCreateVisitorSessionId();
  const currentPath = sanitizeRoutePath(pathname, search);
  const pageTitle = getReadablePageTitle(pathname);
  const deviceType = detectDeviceType();
  const screenLabel = getScreenLabel();
  const referrerHost = getReferrerHost();

  const createFreshSession = async (id: string) => {
    await setDoc(doc(db, 'visitorSessions', id), {
      sessionId: id,
      currentPath,
      pageTitle,
      deviceType,
      referrerHost,
      screenLabel,
      status: 'active',
      pageViews: 1,
      enteredAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
    });
    markSessionCreated(id);
    return id;
  };

  if (!alreadyCreated) {
    try {
      return await createFreshSession(sessionId);
    } catch {
      // If sessionId unexpectedly collided in Firestore, retry once with a fresh ID
      const freshId = resetSessionCreated();
      return await createFreshSession(freshId);
    }
  }

  try {
    await updateDoc(doc(db, 'visitorSessions', sessionId), {
      currentPath,
      pageTitle,
      deviceType,
      screenLabel,
      status: 'active',
      pageViews: increment(1),
      lastSeenAt: serverTimestamp(),
    });
    return sessionId;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : '';
    if (code === 'not-found' || msg.includes('No document to update')) {
      const freshId = resetSessionCreated();
      return await createFreshSession(freshId);
    }
    throw err;
  }
}

export async function sendVisitorHeartbeat(status: VisitorSessionStatus): Promise<void> {
  const { sessionId, alreadyCreated } = getOrCreateVisitorSessionId();
  if (!alreadyCreated) return;
  try {
    await updateDoc(doc(db, 'visitorSessions', sessionId), {
      status,
      lastSeenAt: serverTimestamp(),
    });
  } catch {
    // Heartbeat failures are non-fatal
  }
}

export function subscribeToRealtimeVisitors(
  onData: (sessions: VisitorSession[]) => void,
  onError?: (message: string) => void
): () => void {
  const q = query(collection(db, 'visitorSessions'), orderBy('lastSeenAt', 'desc'), limit(120));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: VisitorSession[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          sessionId: String(raw.sessionId || d.id),
          currentPath: String(raw.currentPath || '/'),
          pageTitle: String(raw.pageTitle || 'Storefront'),
          deviceType: (raw.deviceType as VisitorDeviceType) || 'Desktop',
          referrerHost: raw.referrerHost ? String(raw.referrerHost) : 'Direct',
          screenLabel: raw.screenLabel ? String(raw.screenLabel) : undefined,
          status: (raw.status as VisitorSessionStatus) || 'active',
          pageViews: Number(raw.pageViews || 1),
          enteredAt: tsToIso(raw.enteredAt),
          lastSeenAt: tsToIso(raw.lastSeenAt),
        };
      });
      onData(list);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : 'Unable to stream live visitors.';
      onError?.(msg);
      try {
        handleFirestoreError(error, OperationType.LIST, 'visitorSessions');
      } catch {
        // Already surfaced through onError callback
      }
    }
  );
}

export function subscribeToRealtimeClicks(
  onData: (clicks: ClickEvent[]) => void,
  onError?: (message: string) => void
): () => void {
  const q = query(collection(db, 'clicks'), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ClickEvent[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          productId: String(raw.productId || ''),
          productName: raw.productName ? String(raw.productName) : undefined,
          category: raw.category ? String(raw.category) : undefined,
          platform: (raw.platform as AffiliatePlatformName) || 'Other',
          merchantName: String(raw.merchantName || ''),
          referrer: raw.referrer ? String(raw.referrer) : undefined,
          sourcePage: raw.sourcePage ? String(raw.sourcePage) : undefined,
          createdAt: tsToIso(raw.createdAt),
        };
      });
      onData(list);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : 'Unable to stream live clicks.';
      onError?.(msg);
    }
  );
}

export async function purgeStaleVisitorSessions(
  sessions: VisitorSession[],
  staleMinutes = 15
): Promise<number> {
  const cutoff = Date.now() - staleMinutes * 60 * 1000;
  const targets = sessions
    .filter((s) => {
      if (s.status === 'offline') return true;
      if (!s.lastSeenAt) return true;
      return new Date(s.lastSeenAt).getTime() < cutoff;
    })
    .slice(0, 100);

  if (targets.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    targets.forEach((s) => {
      batch.delete(doc(db, 'visitorSessions', s.id));
    });
    await batch.commit();
    return targets.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'visitorSessions/batch');
  }
}
