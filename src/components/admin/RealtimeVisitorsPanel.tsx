import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ExternalLink,
  Globe,
  Laptop,
  MousePointerClick,
  Search,
  Smartphone,
  Tablet,
  Trash2,
  Users,
} from 'lucide-react';
import { purgeStaleVisitorSessions } from '../../lib/visitorTracker';
import type { ClickEvent, VisitorSession, VisitorSessionStatus } from '../../types/models';

const ACTIVE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes
const IDLE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export function getVisitorPresenceState(
  session: VisitorSession,
  nowMs: number
): VisitorSessionStatus {
  if (session.status === 'offline') return 'offline';
  if (!session.lastSeenAt) return 'offline';
  const ageMs = Math.max(0, nowMs - new Date(session.lastSeenAt).getTime());
  if (ageMs > IDLE_WINDOW_MS) return 'offline';
  if (session.status === 'idle' || ageMs > ACTIVE_WINDOW_MS) return 'idle';
  return 'active';
}

function formatRelativeAge(iso?: string, nowMs = Date.now()): string {
  if (!iso) return 'just now';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}

function formatDuration(enteredIso?: string, lastSeenIso?: string, nowMs = Date.now()): string {
  if (!enteredIso) return '0s';
  const start = new Date(enteredIso).getTime();
  const end = lastSeenIso ? Math.min(nowMs, new Date(lastSeenIso).getTime()) : nowMs;
  const sec = Math.max(0, Math.floor((end - start) / 1000));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${mins}m ${remSec}s`;
}

export function RealtimeVisitorsPanel({
  sessions,
  liveClicks,
  streamError,
  onSuccess,
  onError,
}: {
  sessions: VisitorSession[];
  liveClicks: ClickEvent[];
  streamError?: string | null;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [viewFilter, setViewFilter] = useState<'live' | 'all'>('live');
  const [searchQuery, setSearchQuery] = useState('');
  const [purging, setPurging] = useState(false);

  // Update relative timestamps in UI state every 5 seconds (zero Firestore reads)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const enriched = useMemo(
    () =>
      sessions.map((s) => ({
        session: s,
        presence: getVisitorPresenceState(s, nowMs),
      })),
    [sessions, nowMs]
  );

  const activeList = useMemo(() => enriched.filter((e) => e.presence === 'active'), [enriched]);
  const idleList = useMemo(() => enriched.filter((e) => e.presence === 'idle'), [enriched]);
  const liveOrIdleList = useMemo(
    () => enriched.filter((e) => e.presence === 'active' || e.presence === 'idle'),
    [enriched]
  );

  const totalPageViews = useMemo(
    () => liveOrIdleList.reduce((sum, item) => sum + (item.session.pageViews || 1), 0),
    [liveOrIdleList]
  );

  const avgPagesPerVisitor = useMemo(() => {
    if (liveOrIdleList.length === 0) return '0.0';
    return (totalPageViews / liveOrIdleList.length).toFixed(1);
  }, [liveOrIdleList.length, totalPageViews]);

  const deviceBreakdown = useMemo(() => {
    const counts = { Mobile: 0, Desktop: 0, Tablet: 0 };
    liveOrIdleList.forEach(({ session }) => {
      if (session.deviceType === 'Mobile') counts.Mobile += 1;
      else if (session.deviceType === 'Tablet') counts.Tablet += 1;
      else counts.Desktop += 1;
    });
    return counts;
  }, [liveOrIdleList]);

  const topActivePages = useMemo(() => {
    const map = new Map<string, { path: string; title: string; count: number }>();
    liveOrIdleList.forEach(({ session }) => {
      const key = session.currentPath || '/';
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          path: key,
          title: session.pageTitle || key,
          count: 1,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, 8);
  }, [liveOrIdleList]);

  const topReferrers = useMemo(() => {
    const map = new Map<string, number>();
    liveOrIdleList.forEach(({ session }) => {
      const host = session.referrerHost || 'Direct';
      map.set(host, (map.get(host) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [liveOrIdleList]);

  const filteredRows = useMemo(() => {
    const base = viewFilter === 'live' ? liveOrIdleList : enriched;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      ({ session }) =>
        session.currentPath.toLowerCase().includes(q) ||
        session.pageTitle.toLowerCase().includes(q) ||
        session.deviceType.toLowerCase().includes(q) ||
        (session.referrerHost || '').toLowerCase().includes(q) ||
        session.sessionId.toLowerCase().includes(q)
    );
  }, [enriched, liveOrIdleList, viewFilter, searchQuery]);

  const staleCount = useMemo(
    () =>
      sessions.filter((s) => {
        if (s.status === 'offline') return true;
        if (!s.lastSeenAt) return true;
        return nowMs - new Date(s.lastSeenAt).getTime() > 15 * 60 * 1000;
      }).length,
    [sessions, nowMs]
  );

  const handlePurgeStale = async () => {
    setPurging(true);
    try {
      const deleted = await purgeStaleVisitorSessions(sessions, 15);
      onSuccess(
        deleted > 0
          ? `Cleared ${deleted} offline or inactive visitor session${deleted === 1 ? '' : 's'}.`
          : 'No offline or stale sessions older than 15 minutes to clear.'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to clear stale sessions.');
    } finally {
      setPurging(false);
    }
  };

  const liveTotal = liveOrIdleList.length;

  return (
    <div className="space-y-6">
      {streamError && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
          Live visitor stream warning: {streamError}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Now</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          </div>
          <div className="font-mono-tabular text-3xl font-bold text-slate-900 mt-1.5">
            {activeList.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Browsing storefront (&lt;2m)</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Idle / Background</div>
          <div className="font-mono-tabular text-3xl font-bold text-amber-600 mt-1.5">
            {idleList.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Tab open or 2–5m idle</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Active Page Views</div>
          <div className="font-mono-tabular text-3xl font-bold text-blue-700 mt-1.5">
            {totalPageViews}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Avg {avgPagesPerVisitor} pages / visitor</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Mobile Shoppers</div>
          <div className="font-mono-tabular text-3xl font-bold text-slate-900 mt-1.5">
            {liveTotal > 0 ? Math.round((deviceBreakdown.Mobile / liveTotal) * 100) : 0}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {deviceBreakdown.Mobile} Mobile · {deviceBreakdown.Desktop} Desktop
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Recent Sessions</div>
          <div className="font-mono-tabular text-3xl font-bold text-slate-900 mt-1.5">
            {sessions.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Latest tracked storefront visits</div>
        </div>
      </div>

      {/* Live Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Active Pages */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-600" />
              <span>Pages Being Viewed Right Now</span>
            </h3>
            <span className="text-xs text-slate-500 font-mono-tabular">{liveTotal} active</span>
          </div>

          {topActivePages.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No active storefront visitors right now. Open the storefront in another tab to watch live page navigation.
            </div>
          ) : (
            <div className="space-y-3">
              {topActivePages.map((item) => {
                const pct = liveTotal > 0 ? Math.round((item.count / liveTotal) * 100) : 0;
                return (
                  <div key={item.path} className="space-y-1">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 truncate block">
                          {item.title}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 truncate block">
                          {item.path}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-tabular font-bold text-blue-700">
                          {item.count} {item.count === 1 ? 'visitor' : 'visitors'}
                        </span>
                        <a
                          href={`#${item.path}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-400 hover:text-slate-800"
                          title="Open page in storefront"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Devices & Traffic Sources */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="space-y-3">
            <h3 className="font-display font-bold text-sm text-slate-900">Device Split (Live)</h3>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Mobile', count: deviceBreakdown.Mobile, icon: <Smartphone className="w-3.5 h-3.5 text-blue-600" /> },
                { label: 'Desktop', count: deviceBreakdown.Desktop, icon: <Laptop className="w-3.5 h-3.5 text-slate-700" /> },
                { label: 'Tablet', count: deviceBreakdown.Tablet, icon: <Tablet className="w-3.5 h-3.5 text-indigo-600" /> },
              ].map((d) => {
                const pct = liveTotal > 0 ? Math.round((d.count / liveTotal) * 100) : 0;
                return (
                  <div key={d.label} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        {d.icon}
                        {d.label}
                      </span>
                      <span className="font-mono-tabular text-slate-600">
                        {d.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-slate-900 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-slate-600" />
              <span>Traffic Sources (Live)</span>
            </h3>
            {topReferrers.length === 0 ? (
              <p className="text-xs text-slate-500">No active referrers right now.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {topReferrers.map(([host, count]) => (
                  <div key={host} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 truncate">{host}</span>
                    <span className="font-mono-tabular font-semibold text-slate-900">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Visitors Session Feed */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Realtime Visitor Sessions</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Updates automatically as shoppers browse the storefront (anonymous session telemetry, zero PII).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter path, title, device..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg w-48"
              />
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewFilter('live')}
                className={`px-3 py-1.5 ${
                  viewFilter === 'live' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Active ({liveOrIdleList.length})
              </button>
              <button
                type="button"
                onClick={() => setViewFilter('all')}
                className={`px-3 py-1.5 border-l border-slate-200 ${
                  viewFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                All Recent ({sessions.length})
              </button>
            </div>

            {staleCount > 0 && (
              <button
                type="button"
                disabled={purging}
                onClick={handlePurgeStale}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{purging ? 'Clearing...' : `Clear Stale (${staleCount})`}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Session</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Current Page</th>
                <th className="py-2.5 px-4">Device</th>
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-4 text-right">Pages</th>
                <th className="py-2.5 px-4 text-right">Duration</th>
                <th className="py-2.5 px-4 text-right">Last Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    {viewFilter === 'live'
                      ? 'No visitors currently active in the storefront.'
                      : 'No visitor sessions recorded yet.'}
                  </td>
                </tr>
              ) : (
                filteredRows.slice(0, 60).map(({ session, presence }) => (
                  <tr key={session.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600">
                      {session.sessionId.slice(0, 12)}…
                    </td>
                    <td className="py-2.5 px-4">
                      {presence === 'active' && (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          Active
                        </span>
                      )}
                      {presence === 'idle' && (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                          <span className="w-2 h-2 rounded-full bg-amber-400" />
                          Idle
                        </span>
                      )}
                      {presence === 'offline' && (
                        <span className="inline-flex items-center gap-1.5 text-slate-500">
                          <span className="w-2 h-2 rounded-full bg-slate-300" />
                          Offline
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 max-w-[260px]">
                      <div className="font-medium text-slate-900 truncate">{session.pageTitle}</div>
                      <a
                        href={`#${session.currentPath}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-[11px] text-blue-600 hover:underline truncate block"
                      >
                        {session.currentPath}
                      </a>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      <span className="font-medium">{session.deviceType}</span>
                      {session.screenLabel && (
                        <span className="block font-mono text-[10px] text-slate-400">
                          {session.screenLabel}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{session.referrerHost || 'Direct'}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                      {session.pageViews}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-600">
                      {formatDuration(session.enteredAt, session.lastSeenAt, nowMs)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-500">
                      {formatRelativeAge(session.lastSeenAt, nowMs)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Outbound Affiliate Click Stream */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
              <MousePointerClick className="w-4 h-4 text-blue-600" />
              <span>Realtime Outbound Affiliate Clicks</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live feed of Buy Now referrals logged as visitors head to Shopee, Lazada, or Amazon.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">{liveClicks.length} latest</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4">Platform</th>
                <th className="py-2.5 px-4">Merchant</th>
                <th className="py-2.5 px-4">Source Page</th>
                <th className="py-2.5 px-4 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {liveClicks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No outbound clicks recorded yet.
                  </td>
                </tr>
              ) : (
                liveClicks.slice(0, 15).map((clk) => (
                  <tr key={clk.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {clk.productName || clk.productId}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{clk.platform}</td>
                    <td className="py-2.5 px-4 text-slate-600">{clk.merchantName}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">{clk.sourcePage || '/'}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-500">
                      {formatRelativeAge(clk.createdAt, nowMs)}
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
