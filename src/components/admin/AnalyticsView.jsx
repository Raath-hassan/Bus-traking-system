import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  Radio,
  ShieldCheck,
  TrendingUp,
  Search,
  AlertCircle,
  ArrowUpRight,
} from 'lucide-react';
import { subscribeAllUsers } from '../../services/transitService.js';
import { formatTimeAgo, isBusLocationFresh } from '../../utils/geo.js';
import { AnalyticsViewSkeleton } from './AdminSkeletonViews.jsx';

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

function formatShortDate(ts) {
  const ms = toMillis(ts);
  if (!ms) return 'Recent';
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * AnalyticsView:
 * Live Firestore analytics powered directly by the `users` collection and
 * cross-referenced with active driver GPS telemetry (`bus_locations`).
 */
export default function AnalyticsView({
  busLocations = [],
  routes = [],
  nowTick = Date.now(),
  previewSkeletons = false,
  onNavigateTab,
}) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [driverFilter, setDriverFilter] = useState('all'); // 'all' | 'active' | 'offline'
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setLoading(true);
    setErrorMsg('');
    let unsubscribe = () => {};

    try {
      unsubscribe = subscribeAllUsers(
        (list) => {
          setUsers(list);
          setLoading(false);
          setErrorMsg('');
        },
        (err) => {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Unable to load analytics from the users collection.'
          );
          setLoading(false);
        }
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to subscribe to the users collection.'
      );
      setLoading(false);
    }

    return () => unsubscribe();
  }, []);

  const analytics = useMemo(() => {
    const passengers = users.filter((u) => u.role === 'passenger');
    const drivers = users.filter((u) => u.role === 'driver');
    const admins = users.filter((u) => u.role === 'admin');

    const telemetryByDriverId = new Map();
    busLocations.forEach((loc) => {
      telemetryByDriverId.set(loc.id, loc);
    });

    const driverRows = drivers.map((driver) => {
      const telemetry = telemetryByDriverId.get(driver.id) || null;
      const isActiveNow = telemetry ? isBusLocationFresh(telemetry, nowTick) : false;
      const assignedRoutes = routes.filter((r) => r.assignedDriverId === driver.id);
      return {
        ...driver,
        telemetry,
        isActiveNow,
        assignedRoutes,
      };
    });

    const activeDrivers = driverRows.filter((d) => d.isActiveNow);
    const offlineDrivers = driverRows.filter((d) => !d.isActiveNow);

    // 7-day registration activity computed from real createdAt timestamps
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const recentPassengersCount = passengers.filter(
      (p) => nowTick - toMillis(p.createdAt) <= sevenDaysMs && toMillis(p.createdAt) > 0
    ).length;
    const recentDriversCount = drivers.filter(
      (d) => nowTick - toMillis(d.createdAt) <= sevenDaysMs && toMillis(d.createdAt) > 0
    ).length;

    const totalAccounts = users.length;
    const passengerShare =
      totalAccounts > 0 ? Math.round((passengers.length / totalAccounts) * 100) : 0;
    const driverShare =
      totalAccounts > 0 ? Math.round((drivers.length / totalAccounts) * 100) : 0;
    const adminShare = Math.max(0, 100 - passengerShare - driverShare);

    const activeDriverRate =
      drivers.length > 0 ? Math.round((activeDrivers.length / drivers.length) * 100) : 0;

    // Build 7-day daily signup series from real timestamps
    const dailyBuckets = [];
    for (let i = 6; i >= 0; i -= 1) {
      const dayDate = new Date(nowTick - i * 24 * 60 * 60 * 1000);
      dayDate.setHours(0, 0, 0, 0);
      const startMs = dayDate.getTime();
      const endMs = startMs + 24 * 60 * 60 * 1000;
      const dayPassengers = passengers.filter((p) => {
        const ms = toMillis(p.createdAt);
        return ms >= startMs && ms < endMs;
      }).length;
      const dayDrivers = drivers.filter((d) => {
        const ms = toMillis(d.createdAt);
        return ms >= startMs && ms < endMs;
      }).length;

      dailyBuckets.push({
        label: dayDate.toLocaleDateString(undefined, { weekday: 'short' }),
        dateLabel: dayDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        passengers: dayPassengers,
        drivers: dayDrivers,
        total: dayPassengers + dayDrivers,
      });
    }

    const maxDaily = Math.max(1, ...dailyBuckets.map((b) => b.total));

    return {
      totalAccounts,
      passengers,
      drivers,
      admins,
      driverRows,
      activeDrivers,
      offlineDrivers,
      recentPassengersCount,
      recentDriversCount,
      passengerShare,
      driverShare,
      adminShare,
      activeDriverRate,
      dailyBuckets,
      maxDaily,
      recentUsers: users.slice(0, 6),
    };
  }, [users, busLocations, routes, nowTick]);

  const filteredDriverRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analytics.driverRows.filter((d) => {
      if (driverFilter === 'active' && !d.isActiveNow) return false;
      if (driverFilter === 'offline' && d.isActiveNow) return false;
      if (!q) return true;
      return (
        (d.name || '').toLowerCase().includes(q) ||
        (d.email || '').toLowerCase().includes(q) ||
        (d.assignedBusNumber || '').toLowerCase().includes(q)
      );
    });
  }, [analytics.driverRows, driverFilter, searchQuery]);

  if (previewSkeletons || loading) {
    return <AnalyticsViewSkeleton />;
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Primary Summary Cards (Users Collection) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Total Registered Passengers */}
        <div className="p-5 rounded-2xl tp-panel flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-400">
                Total Registered Passengers
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-cyan-300 tabular-nums">
                {analytics.passengers.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs">
            <span className="text-slate-400 font-mono tabular-nums">
              {analytics.passengerShare}% of users · +{analytics.recentPassengersCount} (7d)
            </span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('passengers')}
                className="text-cyan-400 hover:text-cyan-300 font-semibold inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
              >
                <span>Directory</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Card 2: Active Drivers */}
        <div className="p-5 rounded-2xl tp-panel flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-400">Active Drivers</p>
              <p className="mt-2 font-display text-3xl font-bold text-emerald-400 tabular-nums">
                {analytics.activeDrivers.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Radio className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs">
            <span className="text-slate-400 font-mono tabular-nums">
              {analytics.activeDriverRate}% online · {analytics.offlineDrivers.length} offline
            </span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('active')}
                className="text-emerald-400 hover:text-emerald-300 font-semibold inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
              >
                <span>Live Map</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Total Registered Drivers */}
        <div className="p-5 rounded-2xl tp-panel flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-400">
                Registered Drivers
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
                {analytics.drivers.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-300 shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs">
            <span className="text-slate-400 font-mono tabular-nums">
              {analytics.driverShare}% of users · +{analytics.recentDriversCount} (7d)
            </span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('drivers')}
                className="text-cyan-400 hover:text-cyan-300 font-semibold inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
              >
                <span>Manage</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Card 4: Total Users Collection Accounts */}
        <div className="p-5 rounded-2xl tp-panel flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-400">
                Total Users Collection
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
                {analytics.totalAccounts}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 border-t border-white/[0.06] text-xs text-slate-400 font-mono tabular-nums">
            {analytics.passengers.length} passengers · {analytics.drivers.length} drivers ·{' '}
            {analytics.admins.length} admins
          </div>
        </div>
      </section>

      {/* Role Composition Bar */}
      <section className="p-5 rounded-2xl tp-panel space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-white">
            Users Collection Composition
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 font-mono tabular-nums">
            <span className="text-cyan-300">
              Passengers {analytics.passengers.length} ({analytics.passengerShare}%)
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400">
              Drivers {analytics.drivers.length} ({analytics.driverShare}%)
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">
              Admins {analytics.admins.length} ({analytics.adminShare}%)
            </span>
          </div>
        </div>

        <div className="h-2.5 w-full rounded-full bg-[#070B14] border border-white/[0.08] overflow-hidden flex">
          {analytics.totalAccounts > 0 ? (
            <>
              <div
                style={{ width: `${analytics.passengerShare}%` }}
                className="h-full bg-cyan-400 transition-all"
                title={`Passengers: ${analytics.passengers.length}`}
              />
              <div
                style={{ width: `${analytics.driverShare}%` }}
                className="h-full bg-emerald-400 transition-all"
                title={`Drivers: ${analytics.drivers.length}`}
              />
              <div
                style={{ width: `${analytics.adminShare}%` }}
                className="h-full bg-amber-400 transition-all"
                title={`Admins: ${analytics.admins.length}`}
              />
            </>
          ) : null}
        </div>
      </section>

      {/* 2-Column Operational Analytics Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Active Drivers Status Table */}
        <div className="xl:col-span-7 tp-panel rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Driver Activity Breakdown
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                {analytics.activeDrivers.length} active of {analytics.drivers.length} drivers
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#070B14] rounded-lg border border-white/[0.08]">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'offline', label: 'Offline' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDriverFilter(opt.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      driverFilter === opt.id
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="relative w-44">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter driver..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#070B14] border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#070B14]/70 text-xs text-slate-400 border-b border-white/[0.08]">
                <tr>
                  <th className="py-3 px-4 font-medium">Driver</th>
                  <th className="py-3 px-4 font-medium">Bus</th>
                  <th className="py-3 px-4 font-medium">Assigned Route</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Last Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredDriverRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                      {analytics.drivers.length === 0
                        ? 'No drivers registered in the users collection yet.'
                        : 'No drivers match your current filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredDriverRows.map((driver) => (
                    <tr
                      key={driver.id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-medium text-white">{driver.name || 'Driver'}</p>
                        <p className="text-xs text-slate-400">{driver.email || '—'}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-cyan-300">
                        {driver.assignedBusNumber || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">
                        {driver.assignedRoutes.length > 0
                          ? driver.assignedRoutes.map((r) => r.name).join(', ')
                          : 'Unassigned'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            driver.isActiveNow ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              driver.isActiveNow ? 'bg-emerald-400' : 'bg-slate-600'
                            }`}
                          />
                          {driver.isActiveNow ? 'Active' : 'Offline'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-400">
                        {driver.telemetry
                          ? formatTimeAgo(driver.telemetry.timestamp, nowTick)
                          : 'No trip yet'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: 7-Day Registration Activity & Recent Accounts */}
        <div className="xl:col-span-5 space-y-5">
          <div className="tp-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-cyan-400" />
                  <span>7-Day Registration Activity</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Daily signups recorded in Firebase users
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-cyan-300">
                {analytics.recentPassengersCount + analytics.recentDriversCount} new
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
              {analytics.dailyBuckets.map((day) => {
                const heightPct =
                  day.total > 0
                    ? Math.max(14, Math.round((day.total / analytics.maxDaily) * 100))
                    : 6;
                return (
                  <div
                    key={day.dateLabel}
                    className="flex flex-col items-center justify-end h-full gap-1.5"
                    title={`${day.dateLabel}: ${day.passengers} passenger(s), ${day.drivers} driver(s)`}
                  >
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {day.total}
                    </span>
                    <div className="w-full max-w-[26px] flex-1 flex items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-md transition-all ${
                          day.total > 0
                            ? 'bg-gradient-to-t from-blue-600 to-cyan-400'
                            : 'bg-[#141E33]'
                        }`}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500">{day.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="tp-panel rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">
                Latest Registered Users
              </h3>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {analytics.totalAccounts} total
              </span>
            </div>
            {analytics.recentUsers.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No user documents recorded in Firestore yet.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {analytics.recentUsers.map((u) => (
                  <div
                    key={u.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {u.name || u.email || 'User'}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        <span
                          className={`capitalize font-medium ${
                            u.role === 'driver'
                              ? 'text-emerald-400'
                              : u.role === 'admin'
                              ? 'text-amber-300'
                              : 'text-cyan-300'
                          }`}
                        >
                          {u.role || 'passenger'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{u.email || u.id}</span>
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {formatShortDate(u.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
