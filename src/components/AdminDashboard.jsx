import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bus,
  MapPin,
  Route as RouteIcon,
  Users,
  Plus,
  Pencil,
  Trash2,
  Play,
  Square,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Radio,
  UserCheck,
  Info,
  Search,
  Phone,
  Mail,
  X,
  Clock,
  Navigation,
  BarChart3,
  Palette,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardLayout from './DashboardLayout.jsx';
import {
  ActiveBusesSkeleton,
  RoutesManagementSkeleton,
  StopsManagementSkeleton,
  DriversManagementSkeleton,
  PassengersManagementSkeleton,
} from './admin/AdminSkeletonViews.jsx';
import AnalyticsView from './admin/AnalyticsView.jsx';
import DesignStudioView from './admin/DesignStudioView.jsx';
import LeafletMap from './LeafletMap.jsx';
import Transit3DScene from './Transit3DScene.jsx';
import {
  subscribeRoutes,
  subscribeAllStops,
  subscribeDrivers,
  subscribePassengers,
  subscribeActiveBusLocations,
  subscribeAllBusLocations,
  createRoute,
  updateRoute,
  deleteRoute,
  createStop,
  updateStop,
  deleteStop,
  createDriverAccount,
  updateDriverProfile,
  deleteDriverProfile,
  deletePassengerProfile,
  publishBusLocation,
  stopBusTrip,
  seedSampleTransitRoute,
} from '../services/transitService.js';
import { computeBearing, formatTimeAgo, isBusLocationFresh } from '../utils/geo.js';
import { formatAuthError, setPasswordForSignedInAdmin } from '../services/authService.js';

function formatFirestoreDate(ts) {
  if (!ts) return 'Just now / Unknown';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
    if (Number.isNaN(date.getTime())) return 'Unknown';
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Unknown';
  }
}

export default function AdminDashboard() {
  const { user, profile } = useAuth();
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'routes' | 'stops' | 'drivers' | 'passengers'
  const [routes, setRoutes] = useState([]);
  const [allStops, setAllStops] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [passengers, setPassengers] = useState([]);
  const [activeBuses, setActiveBuses] = useState([]);
  const [allBusLocations, setAllBusLocations] = useState([]);
  const [loadingState, setLoadingState] = useState({
    routes: true,
    stops: true,
    drivers: true,
    passengers: true,
    buses: true,
  });
  const [previewSkeletons, setPreviewSkeletons] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const [banner, setBanner] = useState({ type: '', text: '' });

  // Search & Info panel states for Drivers & Passengers
  const [driverSearch, setDriverSearch] = useState('');
  const [selectedDriverInfoId, setSelectedDriverInfoId] = useState(null);
  const [passengerSearch, setPassengerSearch] = useState('');
  const [selectedPassengerInfoId, setSelectedPassengerInfoId] = useState(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState(null);

  // Route form state
  const [editingRouteId, setEditingRouteId] = useState(null);
  const [routeForm, setRouteForm] = useState({
    name: '',
    busNumber: '',
    assignedDriverId: '',
    color: '#0EA5E9',
  });

  // Stop form state
  const [stopRouteId, setStopRouteId] = useState('');
  const [editingStopId, setEditingStopId] = useState(null);
  const [stopForm, setStopForm] = useState({
    name: '',
    latitude: '37.7749',
    longitude: '-122.4194',
    order: '1',
  });

  // Driver form state
  const [editingDriverId, setEditingDriverId] = useState(null);
  const [driverForm, setDriverForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    assignedBusNumber: '',
  });
  const [driverSubmitting, setDriverSubmitting] = useState(false);

  // Admin Demo Simulator state
  const [simRunning, setSimRunning] = useState(false);
  const [simRouteId, setSimRouteId] = useState('');
  const simTimerRef = useRef(null);
  const simStepRef = useRef(0);

  // Admin password setup state
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const u1 = subscribeRoutes((list) => {
      setRoutes(list);
      setLoadingState((prev) => ({ ...prev, routes: false }));
      if (list.length > 0) {
        setStopRouteId((prev) => prev || list[0].id);
        setSimRouteId((prev) => prev || list[0].id);
      }
    });
    const u2 = subscribeAllStops((list) => {
      setAllStops(list);
      setLoadingState((prev) => ({ ...prev, stops: false }));
    });
    const u3 = subscribeDrivers((list) => {
      setDrivers(list);
      setLoadingState((prev) => ({ ...prev, drivers: false }));
    });
    const u4 = subscribeActiveBusLocations((list) => {
      setActiveBuses(list);
      setLoadingState((prev) => ({ ...prev, buses: false }));
    });
    const u5 = subscribePassengers((list) => {
      setPassengers(list);
      setLoadingState((prev) => ({ ...prev, passengers: false }));
    });
    const u6 = subscribeAllBusLocations((list) => {
      setAllBusLocations(list);
    });
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
    };
  }, []);

  const showNotice = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 5000);
  };

  const freshBuses = useMemo(
    () => activeBuses.filter((b) => isBusLocationFresh(b, nowTick)),
    [activeBuses, nowTick]
  );

  const stopsForSelectedRoute = useMemo(
    () =>
      allStops
        .filter((s) => s.routeId === stopRouteId)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [allStops, stopRouteId]
  );

  const filteredDrivers = useMemo(() => {
    const q = driverSearch.trim().toLowerCase();
    if (!q) return drivers;
    return drivers.filter(
      (d) =>
        (d.name || '').toLowerCase().includes(q) ||
        (d.email || '').toLowerCase().includes(q) ||
        (d.phone || '').toLowerCase().includes(q) ||
        (d.assignedBusNumber || '').toLowerCase().includes(q)
    );
  }, [drivers, driverSearch]);

  const filteredPassengers = useMemo(() => {
    const q = passengerSearch.trim().toLowerCase();
    if (!q) return passengers;
    return passengers.filter(
      (p) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.uid || p.id || '').toLowerCase().includes(q)
    );
  }, [passengers, passengerSearch]);

  const selectedDriverInfo = useMemo(
    () => drivers.find((d) => d.id === selectedDriverInfoId) || null,
    [drivers, selectedDriverInfoId]
  );

  const selectedPassengerInfo = useMemo(
    () =>
      passengers.find((p) => p.id === selectedPassengerInfoId) ||
      filteredPassengers[0] ||
      null,
    [passengers, filteredPassengers, selectedPassengerInfoId]
  );

  // Route Handlers
  const handleSaveRoute = async (e) => {
    e.preventDefault();
    try {
      if (editingRouteId) {
        const existing = routes.find((r) => r.id === editingRouteId);
        await updateRoute(editingRouteId, {
          ...routeForm,
          stopIds: existing?.stopIds || [],
        });
        showNotice('success', 'Route updated successfully.');
      } else {
        await createRoute(routeForm);
        showNotice('success', 'New transit route created.');
      }
      setEditingRouteId(null);
      setRouteForm({ name: '', busNumber: '', assignedDriverId: '', color: '#0EA5E9' });
    } catch (err) {
      showNotice('error', err?.message || 'Failed to save route.');
    }
  };

  const handleEditRoute = (route) => {
    setEditingRouteId(route.id);
    setRouteForm({
      name: route.name || '',
      busNumber: route.busNumber || '',
      assignedDriverId: route.assignedDriverId || '',
      color: route.color || '#0EA5E9',
    });
  };

  const handleDeleteRoute = async (routeId) => {
    try {
      await deleteRoute(routeId);
      showNotice('success', 'Route and its stops deleted.');
    } catch (err) {
      showNotice('error', err?.message || 'Failed to delete route.');
    }
  };

  // Stop Handlers
  const handleSaveStop = async (e) => {
    e.preventDefault();
    if (!stopRouteId) {
      showNotice('error', 'Select a route first before adding stops.');
      return;
    }
    const lat = parseFloat(stopForm.latitude);
    const lng = parseFloat(stopForm.longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      showNotice('error', 'Enter valid numeric latitude and longitude.');
      return;
    }

    try {
      if (editingStopId) {
        await updateStop(editingStopId, {
          name: stopForm.name,
          latitude: lat,
          longitude: lng,
          routeId: stopRouteId,
          order: stopForm.order,
        });
        showNotice('success', 'Stop updated.');
      } else {
        await createStop({
          name: stopForm.name,
          latitude: lat,
          longitude: lng,
          routeId: stopRouteId,
          order: stopForm.order,
        });
        showNotice('success', 'Stop added to route.');
      }
      setEditingStopId(null);
      setStopForm((prev) => ({
        name: '',
        latitude: prev.latitude,
        longitude: prev.longitude,
        order: String(stopsForSelectedRoute.length + 2),
      }));
    } catch (err) {
      showNotice('error', err?.message || 'Failed to save stop.');
    }
  };

  const handleEditStop = (stop) => {
    setEditingStopId(stop.id);
    setStopRouteId(stop.routeId);
    setStopForm({
      name: stop.name || '',
      latitude: String(stop.latitude),
      longitude: String(stop.longitude),
      order: String(stop.order ?? 1),
    });
  };

  // Driver Handlers
  const handleSaveDriver = async (e) => {
    e.preventDefault();
    setDriverSubmitting(true);
    try {
      if (editingDriverId) {
        await updateDriverProfile(editingDriverId, {
          name: driverForm.name,
          phone: driverForm.phone,
          assignedBusNumber: driverForm.assignedBusNumber,
        });
        showNotice('success', 'Driver profile updated.');
      } else {
        if (!driverForm.password || driverForm.password.length < 6) {
          showNotice('error', 'Password must be at least 6 characters.');
          setDriverSubmitting(false);
          return;
        }
        await createDriverAccount(driverForm);
        showNotice(
          'success',
          'Driver account created via secondary Firebase instance. Admin session preserved.'
        );
      }
      setEditingDriverId(null);
      setDriverForm({ name: '', phone: '', email: '', password: '', assignedBusNumber: '' });
    } catch (err) {
      showNotice('error', formatAuthError(err));
    } finally {
      setDriverSubmitting(false);
    }
  };

  // Demo Route Seeder
  const handleSeedDemo = async () => {
    try {
      await seedSampleTransitRoute(user?.uid || '');
      showNotice('success', 'Sample route with 5 Downtown Loop stops created.');
    } catch (err) {
      showNotice('error', err?.message || 'Unable to seed sample route.');
    }
  };

  // Live Bus Simulator (writes real moving coordinates to bus_locations/{adminUid} every 3s)
  const toggleSimulator = async () => {
    if (simRunning) {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
      simTimerRef.current = null;
      setSimRunning(false);
      if (user?.uid) await stopBusTrip(user.uid, simRouteId);
      showNotice('success', 'Demo bus simulator stopped.');
      return;
    }

    const targetRoute = routes.find((r) => r.id === simRouteId) || routes[0];
    if (!targetRoute) {
      showNotice('error', 'Create or seed a route before running the simulator.');
      return;
    }

    const routeStops = allStops
      .filter((s) => s.routeId === targetRoute.id)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const waypoints =
      routeStops.length >= 2
        ? routeStops.map((s) => [s.latitude, s.longitude])
        : [
            [37.7749, -122.4194],
            [37.7793, -122.4192],
            [37.7844, -122.4079],
            [37.7918, -122.4005],
            [37.7955, -122.3937],
          ];

    setSimRunning(true);
    simStepRef.current = 0;

    const stepTick = () => {
      const total = waypoints.length;
      const step = simStepRef.current;
      const idx = Math.floor(step / 4) % total;
      const nextIdx = (idx + 1) % total;
      const frac = (step % 4) / 4;
      const [lat1, lng1] = waypoints[idx];
      const [lat2, lng2] = waypoints[nextIdx];
      const lat = lat1 + (lat2 - lat1) * frac;
      const lng = lng1 + (lng2 - lng1) * frac;
      const heading = computeBearing(lat1, lng1, lat2, lng2);

      simStepRef.current += 1;
      publishBusLocation({
        driverId: user.uid,
        routeId: targetRoute.id,
        latitude: lat,
        longitude: lng,
        isActive: true,
        speedKmh: 31,
        heading,
        busNumber: targetRoute.busNumber,
        driverName: `${profile?.name || 'Demo'} (Sim)`,
      });
    };

    stepTick();
    simTimerRef.current = setInterval(stepTick, 3000);
    showNotice('success', `Simulating live bus movement on ${targetRoute.name}.`);
  };

  const navItems = [
    { id: 'active', label: 'Active Buses', icon: Radio, count: freshBuses.length },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'routes', label: 'Routes', icon: RouteIcon, count: routes.length },
    { id: 'stops', label: 'Stops', icon: MapPin, count: allStops.length },
    { id: 'drivers', label: 'Drivers', icon: Users, count: drivers.length },
    { id: 'passengers', label: 'Passengers', icon: UserCheck, count: passengers.length },
    { id: 'design', label: 'Design & Colors', icon: Palette },
  ];

  const sidebarDemoTools = (
    <div className="space-y-2.5">
      <p className="px-1 text-xs font-semibold text-slate-500">Demo &amp; Testing Tools</p>
      {routes.length === 0 && (
        <button
          type="button"
          onClick={handleSeedDemo}
          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-md shadow-cyan-500/15 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Seed Sample Route</span>
        </button>
      )}

      <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.08] space-y-2">
        <label className="block text-[11px] text-slate-400">
          Simulate Moving Bus
        </label>
        <select
          disabled={simRunning}
          value={simRouteId}
          onChange={(e) => setSimRouteId(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E1525] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-cyan-400"
        >
          {routes.length === 0 ? (
            <option value="">No routes</option>
          ) : (
            routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.busNumber} · {r.name}
              </option>
            ))
          )}
        </select>
        <button
          type="button"
          onClick={toggleSimulator}
          className={`w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            simRunning
              ? 'bg-gradient-to-r from-rose-500 to-red-500 hover:from-rose-400 hover:to-red-400 text-white'
              : 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950'
          }`}
        >
          {simRunning ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop Simulator</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Run Bus Demo</span>
            </>
          )}
        </button>
      </div>

      {/* Link / Set Password for Email Login */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (newAdminPassword.length < 6) {
            showNotice('error', 'Password must be at least 6 characters.');
            return;
          }
          setSavingPassword(true);
          try {
            await setPasswordForSignedInAdmin(newAdminPassword);
            setNewAdminPassword('');
            showNotice(
              'success',
              `Email/Password sign-in is now active for ${user?.email || 'your admin account'}.`
            );
          } catch (err) {
            showNotice('error', formatAuthError(err));
          } finally {
            setSavingPassword(false);
          }
        }}
        className="p-3 rounded-xl bg-[#070B14] border border-white/[0.08] space-y-2"
      >
        <label className="block text-[11px] font-medium text-slate-400">
          Set Admin Email Password
        </label>
        <input
          type="password"
          minLength={6}
          value={newAdminPassword}
          onChange={(e) => setNewAdminPassword(e.target.value)}
          placeholder="New password (min 6)"
          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0E1525] border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
        />
        <button
          type="submit"
          disabled={savingPassword || !newAdminPassword}
          className="w-full py-1.5 px-3 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-all cursor-pointer"
        >
          {savingPassword ? 'Saving...' : 'Save Login Password'}
        </button>
      </form>
    </div>
  );

  const headerActions = (
    <button
      type="button"
      onClick={() => setPreviewSkeletons((v) => !v)}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
        previewSkeletons
          ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
          : 'bg-[#141E33] border-white/[0.08] text-slate-400 hover:text-white'
      }`}
    >
      {previewSkeletons ? 'Exit Skeleton View' : 'Preview Skeletons'}
    </button>
  );

  return (
    <DashboardLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      sidebarExtras={sidebarDemoTools}
      headerActions={headerActions}
    >
      {banner.text && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium ${
            banner.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
          }`}
        >
          {banner.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Top 5-Column Tabular KPI Strip (click any card to jump to section) */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          className={`text-left p-4 rounded-2xl tp-panel transition-all cursor-pointer ${
            activeTab === 'active'
              ? '!border-emerald-400/45 shadow-lg shadow-emerald-500/10'
              : 'hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Buses Now</span>
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-emerald-400 tabular-nums">
            {freshBuses.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('routes')}
          className={`text-left p-4 rounded-2xl tp-panel transition-all cursor-pointer ${
            activeTab === 'routes'
              ? '!border-cyan-400/45 shadow-lg shadow-cyan-500/10'
              : 'hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Configured Routes</span>
            <RouteIcon className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
            {routes.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('stops')}
          className={`text-left p-4 rounded-2xl tp-panel transition-all cursor-pointer ${
            activeTab === 'stops'
              ? '!border-cyan-400/45 shadow-lg shadow-cyan-500/10'
              : 'hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Mapped Stops</span>
            <MapPin className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
            {allStops.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('drivers')}
          className={`text-left p-4 rounded-2xl tp-panel transition-all cursor-pointer ${
            activeTab === 'drivers'
              ? '!border-cyan-400/45 shadow-lg shadow-cyan-500/10'
              : 'hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Registered Drivers</span>
            <Users className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
            {drivers.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('passengers')}
          className={`col-span-2 md:col-span-1 text-left p-4 rounded-2xl tp-panel transition-all cursor-pointer ${
            activeTab === 'passengers'
              ? '!border-cyan-400/45 shadow-lg shadow-cyan-500/10'
              : 'hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Registered Passengers</span>
            <UserCheck className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-cyan-300 tabular-nums">
            {passengers.length}
          </p>
        </button>
      </section>

      {/* TAB 1: ACTIVE BUSES */}
      {activeTab === 'active' &&
        (previewSkeletons || loadingState.buses ? (
          <ActiveBusesSkeleton />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">
                  Live Fleet Map (OpenStreetMap)
                </h2>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  {freshBuses.length} live signal(s)
                </span>
              </div>
              <LeafletMap
                stops={allStops}
                buses={freshBuses}
                heightClass="h-[420px]"
              />
            </div>

            <div className="xl:col-span-5 space-y-4">
              <div className="h-[190px] tp-panel rounded-2xl overflow-hidden">
                <Transit3DScene activeBusCount={freshBuses.length || 1} compact />
              </div>

              <div className="tp-panel rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-white">
                    Active Bus Streams
                  </h3>
                  <span className="text-xs text-slate-400">Auto-expires &gt;30s</span>
                </div>
                {activeBuses.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No buses are currently marked active. Use &quot;Run Bus Demo&quot; or start a trip from Driver Mode.
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {activeBuses.map((bus) => {
                      const fresh = isBusLocationFresh(bus, nowTick);
                      const route = routes.find((r) => r.id === bus.routeId);
                      return (
                        <div key={bus.id} className="p-4 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors">
                          <div>
                            <div className="flex items-center gap-2">
                              <Bus className="w-4 h-4 text-cyan-400" />
                              <span className="text-sm font-semibold text-white">
                                {bus.busNumber || route?.busNumber || 'Bus'}
                              </span>
                              <span
                                className={`text-xs font-medium ${
                                  fresh ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {fresh ? 'Live' : 'Stale (>30s)'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">
                              {route?.name || bus.routeId} · {bus.driverName || bus.id}
                            </p>
                          </div>
                          <div className="text-right font-mono text-xs tabular-nums">
                            <p className="text-slate-200">
                              {Number(bus.latitude).toFixed(4)}, {Number(bus.longitude).toFixed(4)}
                            </p>
                            <p className="text-slate-500 mt-0.5">
                              {formatTimeAgo(bus.timestamp, nowTick)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

      {/* TAB: ANALYTICS VIEW (USERS COLLECTION SUMMARY & BREAKDOWN) */}
      {activeTab === 'analytics' && (
        <AnalyticsView
          busLocations={allBusLocations}
          routes={routes}
          nowTick={nowTick}
          previewSkeletons={previewSkeletons}
          onNavigateTab={setActiveTab}
        />
      )}

      {/* TAB: ADMIN-ONLY DESIGN, FONTS & COLORS STUDIO */}
      {activeTab === 'design' && <DesignStudioView />}

      {/* TAB 2: ROUTES CRUD */}
      {activeTab === 'routes' &&
        (previewSkeletons || loadingState.routes ? (
          <RoutesManagementSkeleton />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveRoute}
              className="lg:col-span-4 p-5 tp-panel rounded-2xl space-y-4 self-start"
            >
              <h2 className="font-display text-base font-bold text-white">
                {editingRouteId ? 'Edit Route' : 'Add Transit Route'}
              </h2>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Route Name
                </label>
                <input
                  type="text"
                  required
                  value={routeForm.name}
                  onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
                  placeholder="North Campus Express"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Bus Number
                </label>
                <input
                  type="text"
                  required
                  value={routeForm.busNumber}
                  onChange={(e) => setRouteForm({ ...routeForm, busNumber: e.target.value })}
                  placeholder="BUS-205"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Assigned Driver
                </label>
                <select
                  value={routeForm.assignedDriverId}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, assignedDriverId: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="">Unassigned</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.assignedBusNumber || d.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-slate-950 font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{editingRouteId ? 'Update Route' : 'Create Route'}</span>
                </button>
                {editingRouteId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRouteId(null);
                      setRouteForm({ name: '', busNumber: '', assignedDriverId: '', color: '#06B6D4' });
                    }}
                    className="py-2.5 px-3 rounded-xl bg-[#141E33] hover:bg-[#1C2842] border border-white/[0.08] text-slate-200 text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-8 tp-panel rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-white">All Routes</h3>
                {routes.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSeedDemo}
                    className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    + Seed Sample Route
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#070B14]/70 text-xs text-slate-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Route Name</th>
                      <th className="py-3 px-4 font-medium">Bus</th>
                      <th className="py-3 px-4 font-medium">Assigned Driver</th>
                      <th className="py-3 px-4 font-medium text-right">Stops</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {routes.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                          No routes configured yet. Create one on the left or seed a sample route.
                        </td>
                      </tr>
                    ) : (
                      routes.map((route) => {
                        const driver = drivers.find((d) => d.id === route.assignedDriverId);
                        const stopCount = allStops.filter((s) => s.routeId === route.id).length;
                        return (
                          <tr key={route.id} className="hover:bg-white/[0.03] transition-colors">
                            <td className="py-3 px-4 font-medium text-white">{route.name}</td>
                            <td className="py-3 px-4 font-mono text-xs text-cyan-300">
                              {route.busNumber}
                            </td>
                            <td className="py-3 px-4 text-slate-300">
                              {driver ? driver.name : 'Unassigned'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                              {stopCount}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleEditRoute(route)}
                                  className="p-1.5 rounded-lg hover:bg-white/[0.08] text-slate-300 cursor-pointer"
                                  aria-label={`Edit ${route.name}`}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRoute(route.id)}
                                  className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                                  aria-label={`Delete ${route.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ))}

      {/* TAB 3: STOPS CRUD + CLICK-ON-MAP PICKER */}
      {activeTab === 'stops' &&
        (previewSkeletons || loadingState.stops ? (
          <StopsManagementSkeleton />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-5 space-y-5">
              <form
                onSubmit={handleSaveStop}
                className="p-5 tp-panel rounded-2xl space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-white">
                    {editingStopId ? 'Edit Stop' : 'Add Stop to Route'}
                  </h2>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Target Route
                  </label>
                  <select
                    value={stopRouteId}
                    onChange={(e) => setStopRouteId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-cyan-400"
                  >
                    {routes.length === 0 ? (
                      <option value="">Create a route first</option>
                    ) : (
                      routes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.busNumber})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Stop Name
                    </label>
                    <input
                      type="text"
                      required
                      value={stopForm.name}
                      onChange={(e) => setStopForm({ ...stopForm, name: e.target.value })}
                      placeholder="Central Station"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Order
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={stopForm.order}
                      onChange={(e) => setStopForm({ ...stopForm, order: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white font-mono tabular-nums focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={stopForm.latitude}
                      onChange={(e) => setStopForm({ ...stopForm, latitude: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white font-mono tabular-nums focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={stopForm.longitude}
                      onChange={(e) => setStopForm({ ...stopForm, longitude: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white font-mono tabular-nums focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-slate-950 font-bold cursor-pointer"
                  >
                    {editingStopId ? 'Update Stop' : 'Save Stop'}
                  </button>
                  {editingStopId && (
                    <button
                      type="button"
                      onClick={() => setEditingStopId(null)}
                      className="py-2.5 px-3 rounded-xl bg-[#141E33] hover:bg-[#1C2842] border border-white/[0.08] text-slate-200 text-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="tp-panel rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-white/[0.08]">
                  <h3 className="font-display text-sm font-bold text-white">
                    Ordered Stops ({stopsForSelectedRoute.length})
                  </h3>
                </div>
                <div className="divide-y divide-white/[0.06] max-h-[260px] overflow-y-auto">
                  {stopsForSelectedRoute.length === 0 ? (
                    <p className="p-4 text-xs text-slate-400">
                      No stops on this route yet. Click on the map to pick coordinates.
                    </p>
                  ) : (
                    stopsForSelectedRoute.map((s) => (
                      <div key={s.id} className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-white/[0.02] transition-colors">
                        <div>
                          <p className="text-sm font-medium text-white">
                            <span className="font-mono text-cyan-400 mr-1.5">#{s.order}</span>
                            {s.name}
                          </p>
                          <p className="text-xs font-mono text-slate-500 tabular-nums">
                            {Number(s.latitude).toFixed(5)}, {Number(s.longitude).toFixed(5)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditStop(s)}
                            className="p-1.5 rounded-lg hover:bg-white/[0.08] text-slate-300 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteStop(s.id, s.routeId)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Interactive OpenStreetMap Coordinate Picker */}
            <div className="xl:col-span-7">
              <LeafletMap
                stops={stopsForSelectedRoute}
                pickMode={true}
                pickedLocation={{
                  latitude: parseFloat(stopForm.latitude) || 37.7749,
                  longitude: parseFloat(stopForm.longitude) || -122.4194,
                }}
                onPickLocation={({ latitude, longitude }) =>
                  setStopForm((prev) => ({
                    ...prev,
                    latitude: String(latitude),
                    longitude: String(longitude),
                  }))
                }
                heightClass="h-[540px]"
              />
            </div>
          </div>
        ))}

      {/* TAB 4: DRIVERS CRUD */}
      {activeTab === 'drivers' &&
        (previewSkeletons || loadingState.drivers ? (
          <DriversManagementSkeleton />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveDriver}
              className="lg:col-span-4 p-5 tp-panel rounded-2xl space-y-3.5 self-start"
            >
              <h2 className="font-display text-base font-bold text-white">
                {editingDriverId ? 'Edit Driver' : 'Create Driver Account'}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Uses a secondary Firebase App instance so creating a driver does not sign out your Admin session.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Driver Name
                </label>
                <input
                  type="text"
                  required
                  value={driverForm.name}
                  onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
                  placeholder="Jordan Patel"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={driverForm.phone}
                  onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                  placeholder="+1 555 019 4200"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Assigned Bus Number
                </label>
                <input
                  type="text"
                  required
                  value={driverForm.assignedBusNumber}
                  onChange={(e) =>
                    setDriverForm({ ...driverForm, assignedBusNumber: e.target.value })
                  }
                  placeholder="BUS-104"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {!editingDriverId && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Driver Email
                    </label>
                    <input
                      type="email"
                      required
                      value={driverForm.email}
                      onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })}
                      placeholder="driver@transit.org"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Temporary Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={driverForm.password}
                      onChange={(e) => setDriverForm({ ...driverForm, password: e.target.value })}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={driverSubmitting}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 disabled:opacity-60 text-slate-950 font-bold cursor-pointer"
                >
                  {driverSubmitting
                    ? 'Saving...'
                    : editingDriverId
                    ? 'Update Driver'
                    : 'Create Driver'}
                </button>
                {editingDriverId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDriverId(null);
                      setDriverForm({
                        name: '',
                        phone: '',
                        email: '',
                        password: '',
                        assignedBusNumber: '',
                      });
                    }}
                    className="py-2.5 px-3 rounded-xl bg-[#141E33] hover:bg-[#1C2842] border border-white/[0.08] text-slate-200 text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-8 space-y-5">
              <div className="tp-panel rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="font-display text-sm font-bold text-white">
                    Registered Drivers ({drivers.length})
                  </h3>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={driverSearch}
                      onChange={(e) => setDriverSearch(e.target.value)}
                      placeholder="Search driver, bus, phone..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#070B14] border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#070B14]/70 text-xs text-slate-400 border-b border-white/[0.08]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Name</th>
                        <th className="py-3 px-4 font-medium">Bus</th>
                        <th className="py-3 px-4 font-medium">Assigned Route</th>
                        <th className="py-3 px-4 font-medium">Live Status</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredDrivers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                            {drivers.length === 0
                              ? 'No driver accounts created yet.'
                              : 'No drivers match your search.'}
                          </td>
                        </tr>
                      ) : (
                        filteredDrivers.map((d) => {
                          const assignedRoutes = routes.filter((r) => r.assignedDriverId === d.id);
                          const telemetry = allBusLocations.find((b) => b.id === d.id);
                          const isLive = telemetry ? isBusLocationFresh(telemetry, nowTick) : false;
                          const isSelected = selectedDriverInfoId === d.id;

                          return (
                            <tr
                              key={d.id}
                              className={`hover:bg-white/[0.03] transition-colors ${
                                isSelected ? 'bg-cyan-500/10' : ''
                              }`}
                            >
                              <td className="py-3 px-4">
                                <p className="font-medium text-white">{d.name}</p>
                                <p className="text-xs text-slate-400">{d.email}</p>
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-cyan-300">
                                {d.assignedBusNumber || '—'}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-300">
                                {assignedRoutes.length > 0
                                  ? assignedRoutes.map((r) => r.name).join(', ')
                                  : 'Unassigned'}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                                    isLive ? 'text-emerald-400' : 'text-slate-400'
                                  }`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full ${
                                      isLive ? 'bg-emerald-400' : 'bg-slate-600'
                                    }`}
                                  />
                                  {isLive ? 'Running' : 'Offline'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedDriverInfoId((prev) =>
                                        prev === d.id ? null : d.id
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                                      isSelected
                                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                        : 'bg-[#141E33] hover:bg-[#1C2842] text-cyan-300 border-white/[0.1]'
                                    }`}
                                    aria-label={`View info for ${d.name}`}
                                  >
                                    <Info className="w-3.5 h-3.5" />
                                    <span>Info</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingDriverId(d.id);
                                      setDriverForm({
                                        name: d.name || '',
                                        phone: d.phone || '',
                                        email: d.email || '',
                                        password: '',
                                        assignedBusNumber: d.assignedBusNumber || '',
                                      });
                                    }}
                                    className="p-1.5 rounded-lg hover:bg-white/[0.08] text-slate-300 cursor-pointer"
                                    aria-label={`Edit ${d.name}`}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  {confirmDeleteUserId === d.id ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await deleteDriverProfile(d.id);
                                          setConfirmDeleteUserId(null);
                                          if (selectedDriverInfoId === d.id) {
                                            setSelectedDriverInfoId(null);
                                          }
                                          showNotice('success', `Driver ${d.name} removed.`);
                                        }}
                                        className="px-2 py-1 rounded-md bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUserId(null)}
                                        className="px-1.5 py-1 rounded-md bg-[#141E33] text-slate-300 text-[11px] cursor-pointer"
                                      >
                                        No
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserId(d.id)}
                                      className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                                      aria-label={`Delete ${d.name}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Dedicated Driver Info Detail Card */}
              {selectedDriverInfo && (() => {
                const assignedRoutes = routes.filter(
                  (r) => r.assignedDriverId === selectedDriverInfo.id
                );
                const telemetry = allBusLocations.find(
                  (b) => b.id === selectedDriverInfo.id
                );
                const isLive = telemetry ? isBusLocationFresh(telemetry, nowTick) : false;
                const telemetryRoute = telemetry
                  ? routes.find((r) => r.id === telemetry.routeId)
                  : null;

                return (
                  <div className="rounded-2xl border border-cyan-400/30 bg-[#0E1525]/95 shadow-[0_12px_40px_rgba(2,6,23,0.45)] p-5 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300 font-display font-bold text-base">
                          {(selectedDriverInfo.name || 'D').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2.5">
                            <h4 className="font-display text-base font-bold text-white">
                              {selectedDriverInfo.name}
                            </h4>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                              Driver
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 font-mono mt-0.5">
                            UID: {selectedDriverInfo.uid || selectedDriverInfo.id}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDriverId(selectedDriverInfo.id);
                            setDriverForm({
                              name: selectedDriverInfo.name || '',
                              phone: selectedDriverInfo.phone || '',
                              email: selectedDriverInfo.email || '',
                              password: '',
                              assignedBusNumber: selectedDriverInfo.assignedBusNumber || '',
                            });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#141E33] hover:bg-[#1C2842] border border-white/[0.08] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedDriverInfoId(null)}
                          className="p-1.5 rounded-lg bg-[#141E33] hover:bg-[#1C2842] border border-white/[0.08] text-slate-300 cursor-pointer"
                          aria-label="Close driver info"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.1]">
                        <p className="text-slate-500 flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5" /> Email
                        </p>
                        <p className="mt-1 text-slate-200 font-medium break-all">
                          {selectedDriverInfo.email || '—'}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.1]">
                        <p className="text-slate-500 flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" /> Phone
                        </p>
                        <p className="mt-1 text-slate-200 font-mono">
                          {selectedDriverInfo.phone || 'Not provided'}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.1]">
                        <p className="text-slate-500 flex items-center gap-1">
                          <Bus className="w-3.5 h-3.5" /> Assigned Bus
                        </p>
                        <p className="mt-1 text-cyan-300 font-mono font-semibold">
                          {selectedDriverInfo.assignedBusNumber || 'Unassigned'}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.1]">
                        <p className="text-slate-500 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Created
                        </p>
                        <p className="mt-1 text-slate-200">
                          {formatFirestoreDate(selectedDriverInfo.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[#070B14] border border-white/[0.1]">
                        <p className="text-slate-400 font-semibold mb-1.5 flex items-center gap-1.5">
                          <RouteIcon className="w-3.5 h-3.5 text-cyan-400" />
                          Assigned Routes ({assignedRoutes.length})
                        </p>
                        {assignedRoutes.length === 0 ? (
                          <p className="text-slate-500">No routes currently assigned to this driver.</p>
                        ) : (
                          <ul className="space-y-1 text-slate-200">
                            {assignedRoutes.map((r) => (
                              <li key={r.id} className="flex items-center justify-between">
                                <span>{r.name}</span>
                                <span className="font-mono text-cyan-300">{r.busNumber}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#070B14] border border-white/[0.1]">
                        <p className="text-slate-400 font-semibold mb-1.5 flex items-center gap-1.5">
                          <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                          Live GPS Telemetry
                        </p>
                        {!telemetry ? (
                          <p className="text-slate-500">No GPS trip telemetry recorded yet.</p>
                        ) : (
                          <div className="space-y-1 text-slate-300">
                            <p>
                              Status:{' '}
                              <span
                                className={`font-semibold ${
                                  isLive
                                    ? 'text-emerald-400'
                                    : telemetry.isActive
                                    ? 'text-amber-400'
                                    : 'text-slate-400'
                                }`}
                              >
                                {isLive
                                  ? 'Live (Streaming)'
                                  : telemetry.isActive
                                  ? 'Stale (>30s)'
                                  : 'Trip Stopped'}
                              </span>
                            </p>
                            <p>
                              Last Route: {telemetryRoute?.name || telemetry.routeId || '—'}
                            </p>
                            <p className="font-mono tabular-nums">
                              Coords: {Number(telemetry.latitude || 0).toFixed(5)},{' '}
                              {Number(telemetry.longitude || 0).toFixed(5)} ·{' '}
                              {Math.round(telemetry.speedKmh || 0)} km/h
                            </p>
                            <p className="text-slate-500">
                              Last Ping: {formatTimeAgo(telemetry.timestamp, nowTick)}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        ))}

      {/* TAB 5: REGISTERED PASSENGERS DIRECTORY & INFO */}
      {activeTab === 'passengers' &&
        (previewSkeletons || loadingState.passengers ? (
          <PassengersManagementSkeleton />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 tp-panel rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Registered Passengers ({passengers.length})
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Live list of all passenger accounts registered via Web &amp; Mobile App
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={passengerSearch}
                    onChange={(e) => setPassengerSearch(e.target.value)}
                    placeholder="Search name, email, phone..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#070B14] border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#070B14]/70 text-xs text-slate-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Passenger Name</th>
                      <th className="py-3 px-4 font-medium">Email</th>
                      <th className="py-3 px-4 font-medium">Phone</th>
                      <th className="py-3 px-4 font-medium">Registered</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredPassengers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                          {passengers.length === 0
                            ? 'No passengers have registered yet.'
                            : 'No passengers match your search.'}
                        </td>
                      </tr>
                    ) : (
                      filteredPassengers.map((p) => {
                        const isSelected = selectedPassengerInfo?.id === p.id;
                        return (
                          <tr
                            key={p.id}
                            onClick={() => setSelectedPassengerInfoId(p.id)}
                            className={`hover:bg-white/[0.03] transition-colors cursor-pointer ${
                              isSelected ? 'bg-cyan-500/10' : ''
                            }`}
                          >
                            <td className="py-3 px-4 font-medium text-white">
                              {p.name || 'Passenger'}
                            </td>
                            <td className="py-3 px-4 text-slate-300 text-xs">{p.email || '—'}</td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-300">
                              {p.phone || '—'}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-400">
                              {formatFirestoreDate(p.createdAt)}
                            </td>
                            <td
                              className="py-3 px-4 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedPassengerInfoId(p.id)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                      : 'bg-[#141E33] hover:bg-[#1C2842] text-cyan-300 border-white/[0.1]'
                                  }`}
                                  aria-label={`View info for ${p.name || p.email}`}
                                >
                                  <Info className="w-3.5 h-3.5" />
                                  <span>Info</span>
                                </button>
                                {confirmDeleteUserId === p.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await deletePassengerProfile(p.id);
                                        setConfirmDeleteUserId(null);
                                        if (selectedPassengerInfoId === p.id) {
                                          setSelectedPassengerInfoId(null);
                                        }
                                        showNotice(
                                          'success',
                                          `Passenger profile ${p.name || p.email} deleted.`
                                        );
                                      }}
                                      className="px-2 py-1 rounded-md bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserId(null)}
                                      className="px-1.5 py-1 rounded-md bg-[#141E33] text-slate-300 text-[11px] cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(p.id)}
                                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                                    aria-label={`Delete ${p.name || p.email}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Passenger Info Inspector Card */}
            <div className="lg:col-span-4 p-5 tp-panel rounded-2xl space-y-4 self-start">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Info className="w-4 h-4 text-cyan-400" />
                  <span>Passenger Info</span>
                </h2>
                <span className="text-xs font-mono tabular-nums font-semibold text-cyan-300">
                  {passengers.length} Total
                </span>
              </div>

              {!selectedPassengerInfo ? (
                <div className="p-6 rounded-xl bg-[#070B14] border border-white/[0.1] text-center text-xs text-slate-400">
                  Select any passenger from the list to view their full registration details.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#070B14] border border-white/[0.1] flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 font-display font-bold text-sm shrink-0">
                      {(selectedPassengerInfo.name || 'P').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {selectedPassengerInfo.name || 'Passenger'}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                        {selectedPassengerInfo.role || 'passenger'}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.1] text-xs space-y-2.5">
                    <div>
                      <p className="text-slate-500 flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" /> Email Address
                      </p>
                      <p className="mt-0.5 text-slate-200 font-medium break-all">
                        {selectedPassengerInfo.email || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" /> Phone Number
                      </p>
                      <p className="mt-0.5 text-slate-200 font-mono">
                        {selectedPassengerInfo.phone || 'Not provided'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> Registered On
                      </p>
                      <p className="mt-0.5 text-slate-200">
                        {formatFirestoreDate(selectedPassengerInfo.createdAt)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Firebase UID</p>
                      <p className="mt-0.5 text-slate-400 font-mono text-[11px] break-all">
                        {selectedPassengerInfo.uid || selectedPassengerInfo.id}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
    </DashboardLayout>
  );
}
