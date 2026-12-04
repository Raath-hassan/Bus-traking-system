import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bus,
  CheckCircle2,
  Clock,
  Compass,
  KeyRound,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  Route as RouteIcon,
  Search,
  Ticket,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import LeafletMap from './LeafletMap.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  subscribeRoutes,
  subscribeStopsForRoute,
  subscribeAllStops,
  subscribeRouteBusLocation,
  subscribeActiveBusLocations,
  subscribePassengerBookings,
  createBusBooking,
  cancelBusBooking,
} from '../services/transitService.js';
import {
  updateOwnProfile,
  setPasswordForSignedInUser,
  formatAuthError,
} from '../services/authService.js';
import {
  haversineDistanceKm,
  estimateEtaMinutes,
  findNearestStopEta,
  isBusLocationFresh,
  formatTimeAgo,
} from '../utils/geo.js';

export default function PassengerView() {
  const { user, profile, role, refreshProfile, logout } = useAuth();

  // Multi-screen navigation with back history
  const [activeScreen, setActiveScreen] = useState('map'); // 'map' | 'routes' | 'rides' | 'profile'
  const [screenHistory, setScreenHistory] = useState([]);

  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [stops, setStops] = useState([]);
  const [allStops, setAllStops] = useState([]);
  const [rawBusDocs, setRawBusDocs] = useState([]);
  const [allActiveBuses, setAllActiveBuses] = useState([]);
  const [bookings, setBookings] = useState([]);

  // Discovery & Search state
  const [routeSearch, setRouteSearch] = useState('');
  const [onlyRunningFilter, setOnlyRunningFilter] = useState(false);

  // Bus registration (booking) form state
  const [selectedPickupStopId, setSelectedPickupStopId] = useState('');
  const [seatCount, setSeatCount] = useState(1);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMsg, setBookingMsg] = useState({ type: '', text: '' });

  const [nowTick, setNowTick] = useState(Date.now());
  const [errorMsg, setErrorMsg] = useState('');

  // Profile edit state
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  // Password update state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    setProfileName(profile?.name || user?.displayName || '');
    setProfilePhone(profile?.phone || '');
  }, [profile?.name, profile?.phone, user?.displayName]);

  const navigateTo = (nextScreen) => {
    if (nextScreen === activeScreen) return;
    setScreenHistory((prev) => [...prev, activeScreen]);
    setActiveScreen(nextScreen);
  };

  const handleGoBack = () => {
    if (screenHistory.length > 0) {
      const previous = screenHistory[screenHistory.length - 1];
      setScreenHistory((prev) => prev.slice(0, -1));
      setActiveScreen(previous);
    } else if (activeScreen !== 'map') {
      setActiveScreen('map');
    }
  };

  // Periodic 1s tick to evaluate 30s staleness in real time
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Load all routes, stops, active buses, and passenger's own bookings
  useEffect(() => {
    const unsubRoutes = subscribeRoutes(
      (list) => {
        setRoutes(list);
        if (list.length > 0 && !selectedRouteId) {
          setSelectedRouteId(list[0].id);
        }
      },
      (err) => setErrorMsg(err?.message || 'Failed to load routes.')
    );
    const unsubAllStops = subscribeAllStops(
      setAllStops,
      (err) => setErrorMsg(err?.message || 'Failed to load route stops.')
    );
    const unsubAllBuses = subscribeActiveBusLocations(
      setAllActiveBuses,
      (err) => setErrorMsg(err?.message || 'Failed to monitor active fleet.')
    );
    const unsubBookings = subscribePassengerBookings(
      user?.uid,
      setBookings,
      (err) => setErrorMsg(err?.message || 'Failed to load your bus registrations.')
    );
    return () => {
      unsubRoutes();
      unsubAllStops();
      unsubAllBuses();
      unsubBookings();
    };
  }, [selectedRouteId, user?.uid]);

  // Subscribe to stops & active bus location for currently selected route
  useEffect(() => {
    if (!selectedRouteId) {
      setStops([]);
      setRawBusDocs([]);
      setSelectedPickupStopId('');
      return () => {};
    }

    const unsubStops = subscribeStopsForRoute(
      selectedRouteId,
      (list) => {
        setStops(list);
        setSelectedPickupStopId((prev) =>
          list.some((s) => s.id === prev) ? prev : list[0]?.id || ''
        );
      },
      (err) => setErrorMsg(err?.message || 'Failed to load stops.')
    );
    const unsubBus = subscribeRouteBusLocation(
      selectedRouteId,
      setRawBusDocs,
      (err) => setErrorMsg(err?.message || 'Failed to track bus location.')
    );

    return () => {
      unsubStops();
      unsubBus();
    };
  }, [selectedRouteId]);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || null,
    [routes, selectedRouteId]
  );

  // Filter out stale (>30s) or inactive buses
  const activeFreshBuses = useMemo(
    () => rawBusDocs.filter((b) => isBusLocationFresh(b, nowTick)),
    [rawBusDocs, nowTick]
  );

  const primaryBus = activeFreshBuses[0] || null;
  const nearestEta = useMemo(
    () => (primaryBus ? findNearestStopEta(primaryBus, stops) : null),
    [primaryBus, stops]
  );

  // Group stops & fresh buses by routeId for discovery & All Routes screen
  const stopsByRouteId = useMemo(() => {
    const map = {};
    for (const s of allStops) {
      if (!map[s.routeId]) map[s.routeId] = [];
      map[s.routeId].push(s);
    }
    return map;
  }, [allStops]);

  const freshBusByRouteId = useMemo(() => {
    const map = {};
    for (const b of allActiveBuses) {
      if (isBusLocationFresh(b, nowTick) && !map[b.routeId]) {
        map[b.routeId] = b;
      }
    }
    return map;
  }, [allActiveBuses, nowTick]);

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status === 'waiting' || b.status === 'boarded'),
    [bookings]
  );

  const activeBookingForSelectedRoute = useMemo(
    () => activeBookings.find((b) => b.routeId === selectedRouteId) || null,
    [activeBookings, selectedRouteId]
  );

  const bookingPickupEta = useMemo(() => {
    if (!activeBookingForSelectedRoute || !primaryBus) return null;
    const stop = stops.find((s) => s.id === activeBookingForSelectedRoute.stopId);
    if (!stop) return null;
    const distKm = haversineDistanceKm(
      primaryBus.latitude,
      primaryBus.longitude,
      stop.latitude,
      stop.longitude
    );
    return {
      distanceKm: distKm,
      etaMinutes: estimateEtaMinutes(distKm, primaryBus.speedKmh),
    };
  }, [activeBookingForSelectedRoute, primaryBus, stops]);

  // Search routes by Route Name, Bus Number, OR Stop Name
  const filteredRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    return routes.filter((r) => {
      const routeStops = stopsByRouteId[r.id] || [];
      const isRunning = Boolean(freshBusByRouteId[r.id]);
      if (onlyRunningFilter && !isRunning) return false;
      if (!q) return true;
      const matchesMeta =
        (r.name || '').toLowerCase().includes(q) ||
        (r.busNumber || '').toLowerCase().includes(q);
      const matchesStop = routeStops.some((s) =>
        (s.name || '').toLowerCase().includes(q)
      );
      return matchesMeta || matchesStop;
    });
  }, [routes, stopsByRouteId, freshBusByRouteId, routeSearch, onlyRunningFilter]);

  const handleTrackRoute = (routeId, optionalStopId = '') => {
    setSelectedRouteId(routeId);
    if (optionalStopId) {
      setSelectedPickupStopId(optionalStopId);
    }
    navigateTo('map');
  };

  const handleRegisterBus = async (overrideRoute = null, overrideStop = null) => {
    setBookingMsg({ type: '', text: '' });
    if (!user?.uid) {
      setBookingMsg({ type: 'error', text: 'Please sign in first to register a bus.' });
      return;
    }

    const targetRoute = overrideRoute || selectedRoute;
    if (!targetRoute) {
      setBookingMsg({ type: 'error', text: 'Select a bus route first.' });
      return;
    }

    const routeStops = stopsByRouteId[targetRoute.id] || stops;
    const targetStop =
      overrideStop ||
      routeStops.find((s) => s.id === selectedPickupStopId) ||
      routeStops[0];

    if (!targetStop) {
      setBookingMsg({
        type: 'error',
        text: 'This route has no stops yet. A pickup stop is required to register.',
      });
      return;
    }

    // Prevent duplicate active waiting/boarded registration on the same route
    const duplicate = activeBookings.find((b) => b.routeId === targetRoute.id);
    if (duplicate) {
      setBookingMsg({
        type: 'error',
        text: `You already have an active registration on ${targetRoute.busNumber} (${duplicate.stopName}).`,
      });
      return;
    }

    const liveBusForRoute = freshBusByRouteId[targetRoute.id] || primaryBus;

    setBookingBusy(true);
    try {
      await createBusBooking({
        passengerId: user.uid,
        passengerName: profile?.name || user.displayName || user.email?.split('@')[0] || 'Passenger',
        passengerPhone: profile?.phone || '',
        routeId: targetRoute.id,
        routeName: targetRoute.name,
        busNumber: liveBusForRoute?.busNumber || targetRoute.busNumber,
        driverId: liveBusForRoute?.driverId || targetRoute.assignedDriverId || '',
        stopId: targetStop.id,
        stopName: targetStop.name,
        seats: seatCount,
      });
      setBookingMsg({
        type: 'success',
        text: `Registered for Bus ${targetRoute.busNumber} at "${targetStop.name}". The driver has been notified live!`,
      });
    } catch (err) {
      setBookingMsg({
        type: 'error',
        text: err?.message || 'Unable to register bus right now.',
      });
    } finally {
      setBookingBusy(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    setBookingMsg({ type: '', text: '' });
    try {
      await cancelBusBooking(bookingId);
      setBookingMsg({ type: 'success', text: 'Bus registration cancelled.' });
    } catch (err) {
      setBookingMsg({ type: 'error', text: err?.message || 'Failed to cancel registration.' });
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    if (!profileName.trim()) {
      setProfileMsg({ type: 'error', text: 'Full name cannot be empty.' });
      return;
    }
    setProfileBusy(true);
    try {
      await updateOwnProfile({
        name: profileName,
        phone: profilePhone,
        role: profile?.role || role || 'passenger',
      });
      await refreshProfile();
      setProfileMsg({ type: 'success', text: 'Passenger profile updated in Firebase.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: formatAuthError(err) });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPasswordMsg({ type: '', text: '' });
    if (newPassword.length < 6) {
      setPasswordMsg({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setPasswordBusy(true);
    try {
      await setPasswordForSignedInUser(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({
        type: 'success',
        text: 'Password saved. You can sign in using Email + Password anytime.',
      });
    } catch (err) {
      setPasswordMsg({ type: 'error', text: formatAuthError(err) });
    } finally {
      setPasswordBusy(false);
    }
  };

  const initials = (profile?.name || user?.displayName || user?.email || 'P')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="flex flex-col min-h-[calc(100vh-64px)] bg-[#070B14]">
      {/* Passenger Portal Sub-Navigation Bar */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-white/[0.08] bg-[#0A101E] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 overflow-x-auto">
          {(activeScreen !== 'map' || screenHistory.length > 0) && (
            <button
              type="button"
              onClick={handleGoBack}
              className="px-2.5 py-1.5 rounded-lg bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.08] text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              aria-label="Go back to previous passenger screen"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}

          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Passenger Portal Navigation">
            <button
              type="button"
              onClick={() => navigateTo('map')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeScreen === 'map'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Live Map & Book</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('routes')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeScreen === 'routes'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Find Bus ({routes.length})</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('rides')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeScreen === 'rides'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>
                My Rides {activeBookings.length > 0 ? `(${activeBookings.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeScreen === 'profile'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>My Profile</span>
            </button>
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-4 text-xs text-slate-400 tabular-nums">
          <span>
            Active Buses Now:{' '}
            <strong className="text-emerald-400">{Object.keys(freshBusByRouteId).length}</strong>
          </span>
          <span>
            Your Active Rides:{' '}
            <strong className="text-cyan-300">{activeBookings.length}</strong>
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* SCREEN 1: LIVE MAP & REGISTER FOR PICKUP */}
      {activeScreen === 'map' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Top Route Selector & Live Telemetry Strip */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-white/[0.08] bg-[#0B1120]/85 backdrop-blur-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <label
                htmlFor="passenger-route-select"
                className="text-xs font-semibold text-slate-400 whitespace-nowrap"
              >
                Select Transit Route
              </label>
              <select
                id="passenger-route-select"
                value={selectedRouteId}
                onChange={(e) => {
                  setSelectedRouteId(e.target.value);
                  setBookingMsg({ type: '', text: '' });
                }}
                className="w-full sm:max-w-sm px-3.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-cyan-400 transition-colors"
              >
                {routes.length === 0 ? (
                  <option value="">No routes available</option>
                ) : (
                  routes.map((route) => {
                    const isLive = Boolean(freshBusByRouteId[route.id]);
                    return (
                      <option key={route.id} value={route.id}>
                        {route.name} ({route.busNumber}) {isLive ? '— LIVE NOW' : ''}
                      </option>
                    );
                  })
                )}
              </select>
              <button
                type="button"
                onClick={() => navigateTo('routes')}
                className="px-3 py-2 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.08] text-xs font-semibold text-cyan-300 whitespace-nowrap cursor-pointer"
              >
                Search by Stop / Find Bus
              </button>
            </div>

            {/* Live Telemetry Summary */}
            <div className="flex flex-wrap items-center gap-5 text-xs">
              {primaryBus ? (
                <>
                  <div className="flex items-center gap-2 text-emerald-400 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>
                      Bus {primaryBus.busNumber || selectedRoute?.busNumber}
                      {primaryBus.driverName ? ` · ${primaryBus.driverName}` : ''}
                    </span>
                  </div>
                  <div className="text-slate-200 font-mono tabular-nums">
                    {Math.round(primaryBus.speedKmh || 0)} km/h
                  </div>
                  <div className="text-slate-300 font-mono tabular-nums">
                    Updated {formatTimeAgo(primaryBus.timestamp, nowTick)}
                  </div>
                  {nearestEta && (
                    <div className="flex items-center gap-1.5 text-cyan-300 font-medium tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        Est. {nearestEta.etaMinutes} min to {nearestEta.stop.name} (
                        {nearestEta.distanceKm.toFixed(2)} km)
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-2 text-amber-300 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>No live GPS ping on this route right now</span>
                </div>
              )}
            </div>
          </div>

          {/* Main Split Map + Bus Registration & Ordered Stops */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
            {/* Full-Height OpenStreetMap Canvas */}
            <div className="lg:col-span-8 relative p-4 min-h-[380px]">
              <LeafletMap
                stops={stops}
                buses={activeFreshBuses}
                routeColor={selectedRoute?.color || '#06B6D4'}
                heightClass="h-full min-h-[360px]"
              />

              {/* Overlay Message when no active fresh bus exists */}
              {selectedRouteId && activeFreshBuses.length === 0 && (
                <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-[400] max-w-md w-[90%] bg-[#0E1525]/95 backdrop-blur-md border border-white/[0.12] rounded-2xl p-4 shadow-2xl flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                    <Bus className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      No bus is currently running on this route
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      You can still register your pickup stop on the right so the driver sees your request as soon as the trip begins.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Right Sidebar: Register / Boarding Card + Ordered Stops */}
            <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#0A101E] p-4 overflow-y-auto max-h-[calc(100vh-180px)] space-y-4">
              {/* Bus Registration / Active Boarding Pass Widget */}
              <div className="p-4 rounded-2xl border border-cyan-400/30 bg-[#0E1525] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-cyan-400" />
                    <h2 className="font-display text-sm font-bold text-white">
                      {activeBookingForSelectedRoute
                        ? 'Your Active Bus Registration'
                        : 'Register / Book This Bus'}
                    </h2>
                  </div>
                  {selectedRoute && (
                    <span className="text-xs font-mono text-cyan-300 font-semibold">
                      {selectedRoute.busNumber}
                    </span>
                  )}
                </div>

                {bookingMsg.text && (
                  <div
                    className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                      bookingMsg.type === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    }`}
                  >
                    {bookingMsg.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <span>{bookingMsg.text}</span>
                  </div>
                )}

                {activeBookingForSelectedRoute ? (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.08] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Status</span>
                        <span
                          className={`font-semibold ${
                            activeBookingForSelectedRoute.status === 'boarded'
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {activeBookingForSelectedRoute.status === 'boarded'
                            ? 'Boarded (Driver Confirmed)'
                            : 'Waiting at Stop (Driver Notified)'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Pickup Stop</span>
                        <span className="text-white font-semibold">
                          {activeBookingForSelectedRoute.stopName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between tabular-nums">
                        <span className="text-slate-400">Seats</span>
                        <span className="text-white font-mono">
                          {activeBookingForSelectedRoute.seats}
                        </span>
                      </div>
                      {bookingPickupEta && (
                        <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between text-cyan-300 font-medium tabular-nums">
                          <span>Bus ETA to your stop</span>
                          <span>
                            ~{bookingPickupEta.etaMinutes} min ({bookingPickupEta.distanceKm.toFixed(2)} km)
                          </span>
                        </div>
                      )}
                    </div>

                    {activeBookingForSelectedRoute.status === 'waiting' && (
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(activeBookingForSelectedRoute.id)}
                        className="w-full py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-200 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancel Registration</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-400">
                      Select your boarding stop so the bus driver knows you are waiting to board.
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Pickup Stop
                        </label>
                        <select
                          value={selectedPickupStopId}
                          onChange={(e) => setSelectedPickupStopId(e.target.value)}
                          disabled={stops.length === 0}
                          className="w-full px-2.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-cyan-400"
                        >
                          {stops.length === 0 ? (
                            <option value="">No stops on route</option>
                          ) : (
                            stops.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.order ?? ''}. {s.name}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Seats
                        </label>
                        <select
                          value={seatCount}
                          onChange={(e) => setSeatCount(Number(e.target.value))}
                          className="w-full px-2.5 py-2 rounded-xl bg-[#070B14] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-cyan-400 tabular-nums"
                        >
                          {[1, 2, 3, 4].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={bookingBusy || stops.length === 0 || !selectedRoute}
                      onClick={() => handleRegisterBus()}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Bus className="w-4 h-4" />
                      <span>
                        {bookingBusy
                          ? 'Registering...'
                          : `Register Bus ${selectedRoute?.busNumber || ''} (Notify Driver)`}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Ordered Route Stops */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-sm font-bold text-white">
                    Route Stops ({stops.length})
                  </h2>
                  {primaryBus && (
                    <span className="text-xs font-mono text-cyan-400 tabular-nums">
                      {primaryBus.latitude.toFixed(4)}, {primaryBus.longitude.toFixed(4)}
                    </span>
                  )}
                </div>

                {stops.length === 0 ? (
                  <div className="p-4 rounded-xl border border-white/[0.08] bg-[#070B14] text-xs text-slate-400">
                    No stops have been added to this route yet.
                  </div>
                ) : (
                  <ol className="relative space-y-2.5 before:content-[''] before:absolute before:left-[23px] before:top-6 before:bottom-6 before:w-px before:bg-white/[0.08]">
                    {stops.map((stop, idx) => {
                      const isNearest = nearestEta?.stop?.id === stop.id;
                      const isMyPickupStop = activeBookingForSelectedRoute?.stopId === stop.id;
                      const stopDistKm = primaryBus
                        ? haversineDistanceKm(
                            primaryBus.latitude,
                            primaryBus.longitude,
                            stop.latitude,
                            stop.longitude
                          )
                        : null;
                      const stopEtaMin =
                        stopDistKm !== null
                          ? estimateEtaMinutes(stopDistKm, primaryBus?.speedKmh)
                          : null;

                      return (
                        <li
                          key={stop.id}
                          className={`relative p-3 rounded-xl border transition-colors ${
                            isMyPickupStop
                              ? 'border-emerald-400/50 bg-emerald-500/10'
                              : isNearest
                              ? 'border-cyan-400/50 bg-cyan-500/10'
                              : 'border-white/[0.08] bg-[#0E1525]/85 hover:border-white/[0.15]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`relative z-10 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                                isMyPickupStop
                                  ? 'bg-emerald-400 text-slate-950'
                                  : isNearest
                                  ? 'bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-sm shadow-cyan-500/30'
                                  : 'bg-[#141E33] text-slate-300 border border-white/[0.08]'
                              }`}
                            >
                              {stop.order ?? idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-white truncate">
                                {stop.name}
                              </p>
                              <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                                {Number(stop.latitude).toFixed(4)}, {Number(stop.longitude).toFixed(4)}
                              </p>
                              {stopDistKm !== null && (
                                <div
                                  className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium tabular-nums ${
                                    isNearest ? 'text-cyan-300' : 'text-slate-400'
                                  }`}
                                >
                                  <Navigation className="w-3 h-3" />
                                  <span>
                                    {isNearest ? 'Nearest · ' : ''}Est. {stopEtaMin} min ·{' '}
                                    {stopDistKm.toFixed(2)} km
                                  </span>
                                </div>
                              )}
                              {isMyPickupStop ? (
                                <p className="mt-1 text-xs font-semibold text-emerald-300">
                                  Your selected pickup stop
                                </p>
                              ) : !activeBookingForSelectedRoute ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPickupStopId(stop.id);
                                    handleRegisterBus(selectedRoute, stop);
                                  }}
                                  disabled={bookingBusy}
                                  className="mt-2 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-2 cursor-pointer"
                                >
                                  Board from this stop
                                </button>
                              ) : null}
                            </div>
                            <MapPin className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* SCREEN 2: FIND BUS / ALL ROUTES & STOP SEARCH */}
      {activeScreen === 'routes' && (
        <div className="flex-1 transit-grid-bg p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Find Your Bus by Stop, Route, or Bus #
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Search your stop name below to see which buses serve it, check live GPS status, and register for pickup.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={routeSearch}
                    onChange={(e) => setRouteSearch(e.target.value)}
                    placeholder="Type stop name, route, or bus #..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0E1525] border border-white/[0.12] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setOnlyRunningFilter((v) => !v)}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    onlyRunningFilter
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-[#0E1525] border-white/[0.12] text-slate-300 hover:border-white/[0.25]'
                  }`}
                >
                  {onlyRunningFilter
                    ? `Running Only (${Object.keys(freshBusByRouteId).length})`
                    : `Show All (${routes.length})`}
                </button>
              </div>
            </div>

            {bookingMsg.text && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  bookingMsg.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                {bookingMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{bookingMsg.text}</span>
              </div>
            )}

            {filteredRoutes.length === 0 ? (
              <div className="tp-panel rounded-2xl p-10 text-center">
                <RouteIcon className="w-8 h-8 text-slate-500 mx-auto mb-3" />
                <p className="text-base font-semibold text-white">No matching buses or stops found</p>
                <p className="text-xs text-slate-400 mt-1">
                  Try another stop name, clear the search box, or turn off the Running Only filter.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredRoutes.map((route) => {
                  const routeStops = stopsByRouteId[route.id] || [];
                  const activeBus = freshBusByRouteId[route.id] || null;
                  const alreadyBooked = activeBookings.find((b) => b.routeId === route.id);
                  const matchingStop = routeSearch.trim()
                    ? routeStops.find((s) =>
                        (s.name || '').toLowerCase().includes(routeSearch.trim().toLowerCase())
                      )
                    : null;

                  return (
                    <div
                      key={route.id}
                      className="tp-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border-t-2"
                      style={{ borderTopColor: route.color || '#06B6D4' }}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-mono text-cyan-300 font-semibold">
                              Bus {route.busNumber}
                            </p>
                            <h3 className="font-display text-lg font-bold text-white mt-0.5 truncate">
                              {route.name}
                            </h3>
                          </div>

                          <div
                            className={`text-xs font-semibold px-2.5 py-1 rounded-lg border shrink-0 ${
                              activeBus
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-[#141E33] border-white/[0.08] text-slate-400'
                            }`}
                          >
                            {activeBus ? 'Running Now' : 'Idle / Scheduled'}
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                          <div className="p-2.5 rounded-xl bg-[#070B14] border border-white/[0.06]">
                            <span className="text-slate-500 block">Stops</span>
                            <span className="font-mono font-bold text-white text-sm tabular-nums">
                              {routeStops.length}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-[#070B14] border border-white/[0.06]">
                            <span className="text-slate-500 block">
                              {activeBus ? 'Live Speed' : 'Status'}
                            </span>
                            <span className="font-mono font-bold text-white text-sm tabular-nums">
                              {activeBus ? `${Math.round(activeBus.speedKmh || 0)} km/h` : 'Standby'}
                            </span>
                          </div>
                        </div>

                        {matchingStop && (
                          <div className="mt-3 p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-200">
                            Serves stop: <strong>{matchingStop.name}</strong>
                          </div>
                        )}

                        {routeStops.length > 0 && (
                          <div className="mt-3 text-xs text-slate-400 space-y-1">
                            <p className="truncate">
                              <span className="text-slate-500">Stops:</span>{' '}
                              <span className="text-slate-200">
                                {routeStops.map((s) => s.name).join(' → ')}
                              </span>
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleTrackRoute(route.id, matchingStop?.id || '')}
                          className="py-2.5 px-3 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.1] text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Live Map</span>
                        </button>

                        {alreadyBooked ? (
                          <button
                            type="button"
                            onClick={() => navigateTo('rides')}
                            className="py-2.5 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Registered</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={bookingBusy || routeStops.length === 0}
                            onClick={() =>
                              handleRegisterBus(route, matchingStop || routeStops[0])
                            }
                            className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Ticket className="w-3.5 h-3.5" />
                            <span>Register Bus</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SCREEN 3: MY RIDES / REGISTRATIONS */}
      {activeScreen === 'rides' && (
        <div className="flex-1 transit-grid-bg p-4 sm:p-6 lg:p-8">
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  My Bus Registrations & Boarding Status
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Track every bus you registered for. Status updates live when the driver confirms your boarding.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('routes')}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-display font-bold text-xs self-start sm:self-auto cursor-pointer"
              >
                + Register Another Bus
              </button>
            </div>

            {bookings.length === 0 ? (
              <div className="tp-panel rounded-2xl p-10 text-center">
                <Ticket className="w-8 h-8 text-slate-500 mx-auto mb-3" />
                <p className="text-base font-semibold text-white">No bus registrations yet</p>
                <p className="text-xs text-slate-400 mt-1">
                  Open Live Map or Find Bus, pick your pickup stop, and click Register Bus to notify the driver.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {bookings.map((booking) => {
                  const liveBus = freshBusByRouteId[booking.routeId] || null;
                  const statusColors = {
                    waiting: 'bg-amber-500/10 border-amber-500/35 text-amber-300',
                    boarded: 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300',
                    completed: 'bg-cyan-500/10 border-cyan-500/35 text-cyan-300',
                    cancelled: 'bg-slate-500/10 border-white/[0.1] text-slate-400',
                  };
                  const statusLabel = {
                    waiting: 'Waiting at Stop · Driver Notified',
                    boarded: 'On Board · Driver Confirmed',
                    completed: 'Trip Completed',
                    cancelled: 'Cancelled',
                  };

                  return (
                    <div
                      key={booking.id}
                      className="tp-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-xs font-mono font-bold text-cyan-300">
                            Bus {booking.busNumber}
                          </span>
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${
                              statusColors[booking.status] || statusColors.waiting
                            }`}
                          >
                            {statusLabel[booking.status] || booking.status}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-white truncate">
                          {booking.routeName || 'Transit Route'}
                        </h3>
                        <p className="text-xs text-slate-400 tabular-nums">
                          Pickup Stop: <strong className="text-slate-200">{booking.stopName}</strong> ·{' '}
                          Seats: <strong className="text-slate-200">{booking.seats}</strong>
                          {liveBus ? ` · Live Bus Speed: ${Math.round(liveBus.speedKmh || 0)} km/h` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTrackRoute(booking.routeId, booking.stopId)}
                          className="px-3.5 py-2 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.1] text-xs font-semibold text-cyan-300 cursor-pointer"
                        >
                          Track on Map
                        </button>
                        {booking.status === 'waiting' && (
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(booking.id)}
                            className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-200 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SCREEN 4: MY PROFILE */}
      {activeScreen === 'profile' && (
        <div className="flex-1 transit-grid-bg p-4 sm:p-6 lg:p-8">
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="tp-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 font-display font-bold text-xl flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    {profile?.name || user?.displayName || 'Passenger Account'}
                  </h1>
                  <p className="text-sm text-slate-400">{user?.email}</p>
                  <p className="text-xs font-mono text-slate-500 mt-1">
                    Role: <span className="text-cyan-300 capitalize">{profile?.role || role || 'passenger'}</span> · UID: {user?.uid?.slice(0, 12)}...
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={logout}
                className="px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-xs font-display font-bold text-rose-300 flex items-center gap-2 self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="tp-panel rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-cyan-400" />
                <h2 className="font-display text-base font-bold text-white">
                  Personal Information
                </h2>
              </div>

              {profileMsg.text && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    profileMsg.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  }`}
                >
                  {profileMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{profileMsg.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="+92 300 0000000"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={profileBusy}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-60 text-slate-950 font-display font-bold text-xs cursor-pointer"
                >
                  {profileBusy ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>

            <form onSubmit={handleUpdatePassword} className="tp-panel rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-cyan-400" />
                <h2 className="font-display text-base font-bold text-white">
                  Account Password
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Set or update a password so you can sign in with email and password in addition to Google.
              </p>

              {passwordMsg.text && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    passwordMsg.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  }`}
                >
                  {passwordMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{passwordMsg.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="px-5 py-2.5 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.12] disabled:opacity-60 text-white font-display font-bold text-xs cursor-pointer"
                >
                  {passwordBusy ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
