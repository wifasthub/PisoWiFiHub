import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { recordVisitorPageView, sendVisitorHeartbeat } from '../lib/visitorTracker';

const HEARTBEAT_INTERVAL_MS = 45_000;

export function StorefrontVisitorTracker() {
  const location = useLocation();
  const isStorefrontRoute =
    !location.pathname.startsWith('/admin') && !location.pathname.startsWith('/go/');
  const routeKey = `${location.pathname}${location.search}`;
  const lastTrackedKeyRef = useRef<string>('');
  const lastHeartbeatWriteRef = useRef<number>(0);

  useEffect(() => {
    if (!isStorefrontRoute) {
      if (lastTrackedKeyRef.current) {
        lastTrackedKeyRef.current = '';
        void sendVisitorHeartbeat('offline');
      }
      return;
    }

    // Debounce slightly so SeoHead updates document.title before we capture pageTitle
    const timer = window.setTimeout(() => {
      if (lastTrackedKeyRef.current === routeKey) return;
      lastTrackedKeyRef.current = routeKey;
      lastHeartbeatWriteRef.current = Date.now();
      void recordVisitorPageView(location.pathname, location.search).catch(() => {
        // Non-fatal: analytics should never disrupt public browsing
      });
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isStorefrontRoute, routeKey, location.pathname, location.search]);

  useEffect(() => {
    if (!isStorefrontRoute) return;

    const handleVisibility = () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        if (now - lastHeartbeatWriteRef.current >= 2_000) {
          lastHeartbeatWriteRef.current = now;
          void sendVisitorHeartbeat('idle');
        }
      } else if (document.visibilityState === 'visible') {
        if (now - lastHeartbeatWriteRef.current >= 5_000) {
          lastHeartbeatWriteRef.current = now;
          void sendVisitorHeartbeat('active');
        }
      }
    };

    const handlePageHide = () => {
      void sendVisitorHeartbeat('offline');
    };

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastHeartbeatWriteRef.current = Date.now();
        void sendVisitorHeartbeat('active');
      }
    }, HEARTBEAT_INTERVAL_MS);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [isStorefrontRoute]);

  return null;
}
