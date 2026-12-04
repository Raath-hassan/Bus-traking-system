import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Bus,
  CheckCircle2,
  Clock,
  Compass,
  Gauge,
  KeyRound,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  Play,
  Radio,
  Route as RouteIcon,
  Square,
  User,
  Users,
} from 'lucide-react';
import LeafletMap from './LeafletMap.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  subscribeRoutes,
  subscribeStopsForRoute,
  subscribeRouteBookings,
  publishBusLocation,
  stopBusTrip,
  updateBookingStatus,
} from '../services/transitService.js';
import {
  updateOwnProfile,
  setPasswordForSignedInUser,
  formatAuthError,
} from '../services/authService.js';
import {
  computeBearing,
  haversineDistanceKm,
  estimateEtaMinutes,
  findNearestStopEta,
} from '../utils/geo.js';

function formatElapsedDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function DriverView() {
  const { user, profile, role, refreshProfile, logout } = useAuth();

  // Multi-screen navigation with back history
  const [activeScreen, setActiveScreen] = useState('console'); // 'console' | 'passengers' | 'stops' | 'profile'
  const [screenHistory, setScreenHistory] = useState([]);

  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [stops, setStops] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [bookingActionId, setBookingActionId] = useState('');

  const [isRunning, setIsRunning] = useState(false);
  const [tripStartedAt, setTripStartedAt] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [useSimulator, setUseSimulator] = useState(false);
  const [coords, setCoords] = useState(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Profile edit state
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileBusNumber, setProfileBusNumber] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  // Password update state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });

  const watchIdRef = useRef(null);
  const simTimerRef = useRef(null);
  const lastPublishRef = useRef(0);
  const simStepRef = useRef(0);

  useEffect(() => {
    setProfileName(profile?.name || user?.displayName || '');
    setProfilePhone(profile?.phone || '');
    setProfileBusNumber(profile?.assignedBusNumber || '');
  }, [profile?.name, profile?.phone, profile?.assignedBusNumber, user?.displayName]);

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
    } else if (activeScreen !== 'console') {
      setActiveScreen('console');
    }
  };

  // Live 1s timer while trip is running
  useEffect(() => {
    if (!isRunning) return () => {};
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  // Load routes and auto-select route assigned to this driver
  useEffect(() => {
    const unsub = subscribeRoutes(
      (list) => {
        setRoutes(list);
        if (list.length > 0 && !selectedRouteId) {
          const assigned = list.find((r) => r.assignedDriverId === user?.uid);
          setSelectedRouteId((assigned || list[0]).id);
        }
      },
      (err) => setErrorMsg(err?.message || 'Unable to load routes.')
    );
    return unsub;
  }, [user?.uid, selectedRouteId]);

  useEffect(() => {
    if (!selectedRouteId) {
      setStops([]);
      setBookings([]);
      return () => {};
    }
    const u1 = subscribeStopsForRoute(selectedRouteId, setStops);
    const u2 = subscribeRouteBookings(
      selectedRouteId,
      setBookings,
      (err) => setErrorMsg(err?.message || 'Unable to load passenger bookings.')
    );
    return () => {
      u1();
      u2();
    };
  }, [selectedRouteId]);

  // Cleanup GPS watchers on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (simTimerRef.current) {
        clearInterval(simTimerRef.current);
      }
    };
  }, []);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || null,
    [routes, selectedRouteId]
  );

  const waitingPassengers = useMemo(
    () => bookings.filter((b) => b.status === 'waiting'),
    [bookings]
  );

  const boardedPassengers = useMemo(
    () => bookings.filter((b) => b.status === 'boarded'),
    [bookings]
  );

  const completedPassengers = useMemo(
    () => bookings.filter((b) => b.status === 'completed' || b.status === 'cancelled'),
    [bookings]
  );

  // Map stopId -> array of waiting passengers so stops timeline flags pickup spots
  const waitingByStopId = useMemo(() => {
    const map = {};
    for (const b of waitingPassengers) {
      if (!map[b.stopId]) map[b.stopId] = [];
      map[b.stopId].push(b);
    }
    return map;
  }, [waitingPassengers]);

  const stopLookup = useMemo(() => {
    const map = {};
    for (const s of stops) {
      map[s.id] = s;
    }
    return map;
  }, [stops]);

  const handlePassengerStatusChange = async (bookingId, nextStatus) => {
    setErrorMsg('');
    setBookingActionId(bookingId);
    try {
      await updateBookingStatus(bookingId, nextStatus, user?.uid || '');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to update passenger boarding status.');
    } finally {
      setBookingActionId('');
    }
  };

  const pushPosition = async (latitude, longitude, speedKmh = 28, heading = 0) => {
    if (!user?.uid || !selectedRouteId) return;
    const now = Date.now();
    setCoords({ latitude, longitude, speedKmh, heading });
    setLastUpdatedAt(now);
    try {
      await publishBusLocation({
        driverId: user.uid,
        routeId: selectedRouteId,
        latitude,
        longitude,
        isActive: true,
        speedKmh,
        heading,
        busNumber: selectedRoute?.busNumber || profile?.assignedBusNumber || 'BUS-01',
        driverName: profile?.name || 'Driver',
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to publish GPS update.');
    }
  };

  const startTrip = async () => {
    setErrorMsg('');
    if (!selectedRouteId) {
      setErrorMsg('Please select a route before starting a trip.');
      return;
    }

    if (useSimulator) {
      const waypoints =
        stops.length >= 2
          ? stops.map((s) => [s.latitude, s.longitude])
          : [
              [37.7749, -122.4194],
              [37.7793, -122.4192],
              [37.7844, -122.4079],
              [37.7918, -122.4005],
              [37.7955, -122.3937],
            ];

      const started = Date.now();
      setIsRunning(true);
      setTripStartedAt(started);
      setNowTick(started);
      simStepRef.current = 0;

      const tickSimulator = () => {
        const totalSegments = waypoints.length;
        const step = simStepRef.current;
        const segIdx = Math.floor(step / 5) % totalSegments;
        const nextIdx = (segIdx + 1) % totalSegments;
        const frac = (step % 5) / 5;

        const [lat1, lng1] = waypoints[segIdx];
        const [lat2, lng2] = waypoints[nextIdx];
        const lat = lat1 + (lat2 - lat1) * frac;
        const lng = lng1 + (lng2 - lng1) * frac;
        const heading = computeBearing(lat1, lng1, lat2, lng2);

        simStepRef.current += 1;
        pushPosition(lat, lng, 30, heading);
      };

      tickSimulator();
      simTimerRef.current = setInterval(tickSimulator, 4000);
      return;
    }

    if (!('geolocation' in navigator)) {
      setErrorMsg(
        'Geolocation is not supported in this browser. Enable "Simulated GPS Mode" below to test.'
      );
      return;
    }

    const started = Date.now();
    setIsRunning(true);
    setTripStartedAt(started);
    setNowTick(started);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastPublishRef.current >= 4500) {
          lastPublishRef.current = now;
          const speedKmh = pos.coords.speed ? pos.coords.speed * 3.6 : 24;
          pushPosition(
            pos.coords.latitude,
            pos.coords.longitude,
            speedKmh,
            pos.coords.heading || 0
          );
        }
      },
      (geoErr) => {
        setIsRunning(false);
        setTripStartedAt(null);
        if (geoErr.code === 1) {
          setErrorMsg('Location permission denied. Grant GPS access or enable Simulated GPS Mode.');
        } else {
          setErrorMsg(`GPS error: ${geoErr.message}. You can use Simulated GPS Mode for testing.`);
        }
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
  };

  const stopTrip = async () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setIsRunning(false);
    setTripStartedAt(null);
    if (user?.uid) {
      try {
        await stopBusTrip(user.uid, selectedRouteId);
      } catch (err) {
        setErrorMsg(err?.message || 'Error stopping trip in Firestore.');
      }
    }
  };

  const handleSafeLogout = async () => {
    if (isRunning) {
      await stopTrip();
    }
    await logout();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    if (!profileName.trim()) {
      setProfileMsg({ type: 'error', text: 'Driver full name is required.' });
      return;
    }
    setProfileBusy(true);
    try {
      await updateOwnProfile({
        name: profileName,
        phone: profilePhone,
        assignedBusNumber: profileBusNumber,
        role: profile?.role || role || 'driver',
      });
      await refreshProfile();
      setProfileMsg({ type: 'success', text: 'Driver profile & bus info updated.' });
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

  const driverMapBuses = useMemo(() => {
    if (!coords) return [];
    return [
      {
        id: user?.uid || 'driver-self',
        driverId: user?.uid || 'driver-self',
        routeId: selectedRouteId,
        latitude: coords.latitude,
        longitude: coords.longitude,
        speedKmh: coords.speedKmh || 0,
        heading: coords.heading || 0,
        busNumber: selectedRoute?.busNumber || profile?.assignedBusNumber || 'BUS-01',
        driverName: profile?.name || 'Driver',
        isActive: true,
        timestamp: lastUpdatedAt || nowTick,
      },
    ];
  }, [coords, user?.uid, selectedRouteId, selectedRoute?.busNumber, profile?.assignedBusNumber, profile?.name, lastUpdatedAt, nowTick]);

  const nearestStopInfo = useMemo(
    () => (coords ? findNearestStopEta(coords, stops) : null),
    [coords, stops]
  );

  const initials = (profile?.name || user?.displayName || user?.email || 'D')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="flex flex-col min-h-[calc(100vh-64px)] bg-[#070B14]">
      {/* Driver Portal Sub-Navigation Bar */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-white/[0.08] bg-[#0A101E] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 overflow-x-auto">
          {(activeScreen !== 'console' || screenHistory.length > 0) && (
            <button
              type="button"
              onClick={handleGoBack}
              className="px-2.5 py-1.5 rounded-lg bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.08] text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              aria-label="Go back to previous driver screen"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}

          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Driver Portal Navigation">
            <button
              type="button"
              onClick={() => navigateTo('console')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeScreen === 'console'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Trip Console</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('passengers')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeScreen === 'passengers'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
                  : waitingPassengers.length > 0
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                Passengers ({waitingPassengers.length} waiting)
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('stops')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeScreen === 'stops'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <RouteIcon className="w-3.5 h-3.5" />
              <span>Route & Stops ({stops.length})</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeScreen === 'profile'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Driver Profile</span>
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-4 text-xs tabular-nums">
          <span className="text-slate-400">
            Bus:{' '}
            <strong className="text-white font-mono">
              {selectedRoute?.busNumber || profile?.assignedBusNumber || 'Unassigned'}
            </strong>
          </span>
          <span
            className={`font-semibold ${
              isRunning ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            {isRunning && tripStartedAt
              ? `Active · ${formatElapsedDuration(nowTick - tripStartedAt)}`
              : 'Standby'}
          </span>
        </div>
      </div>

      {/* SCREEN 1: TRIP CONSOLE + LIVE MAP */}
      {activeScreen === 'console' && (
        <div className="flex-1 transit-grid-bg p-4 sm:p-6">
          <div className="max-w-7xl mx-auto space-y-4">
            {/* Live Registered Passengers Alert Banner */}
            {(waitingPassengers.length > 0 || boardedPassengers.length > 0) && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4 text-amber-300" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white tabular-nums">
                      {waitingPassengers.length} passenger(s) waiting for pickup ·{' '}
                      {boardedPassengers.length} on board
                    </p>
                    <p className="text-xs text-amber-200/90 mt-0.5">
                      {waitingPassengers.length > 0
                        ? `Next pickup: ${waitingPassengers[0].passengerName} (${waitingPassengers[0].seats} seat${waitingPassengers[0].seats > 1 ? 's' : ''}) at ${waitingPassengers[0].stopName}`
                        : 'All registered passengers are currently marked on board.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('passengers')}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs shrink-0 cursor-pointer"
                >
                  Open Passenger Queue
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left Cockpit Controls */}
              <div className="lg:col-span-5 card-3d rounded-3xl p-6 flex flex-col justify-between">
                <div>
                  {/* Status Hero */}
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-16 h-16 rounded-2xl flex items-center justify-center border transition-all duration-300 shrink-0 ${
                        isRunning
                          ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300 shadow-lg shadow-emerald-500/20'
                          : 'bg-[#141E33] border-white/[0.1] text-slate-400'
                      }`}
                    >
                      <Bus className="w-8 h-8" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Radio
                          className={`w-4 h-4 ${isRunning ? 'text-emerald-400' : 'text-slate-500'}`}
                        />
                        <span className="font-display text-xl font-bold text-white">
                          Trip Status: {isRunning ? 'Running' : 'Stopped'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1 truncate">
                        {profile?.name || 'Driver'} · Bus{' '}
                        {selectedRoute?.busNumber || profile?.assignedBusNumber || 'Unassigned'}
                      </p>
                      {isRunning && tripStartedAt && (
                        <p className="text-xs font-mono text-emerald-300 mt-1 tabular-nums flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Elapsed: {formatElapsedDuration(nowTick - tripStartedAt)}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="mt-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-200">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Route Selector */}
                  <div className="mt-5">
                    <label className="block text-xs font-semibold text-slate-400 mb-2">
                      Assigned / Active Route
                    </label>
                    <select
                      disabled={isRunning}
                      value={selectedRouteId}
                      onChange={(e) => setSelectedRouteId(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white disabled:opacity-60 focus:outline-none focus:border-cyan-400 transition-colors"
                    >
                      {routes.length === 0 ? (
                        <option value="">No routes available — create one in Admin Dashboard</option>
                      ) : (
                        routes.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} ({r.busNumber})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {/* Mode Toggle: Real Browser GPS vs Route Simulator */}
                  <div className="mt-4 flex items-center justify-between p-3.5 rounded-xl bg-[#070B14]/80 border border-white/[0.08]">
                    <div className="flex items-center gap-2.5">
                      <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-slate-200">
                          Simulated Route GPS Mode
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Useful for desktop demos when physical GPS is stationary
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => setUseSimulator((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                        useSimulator
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-[#141E33] text-slate-300 hover:bg-[#1B2844] border border-white/[0.08]'
                      }`}
                    >
                      {useSimulator ? 'Enabled' : 'Real GPS'}
                    </button>
                  </div>

                  {/* 4-cell Telemetry Readout */}
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-[#070B14] border border-white/[0.08]">
                      <span className="text-xs text-slate-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-cyan-400" /> Latitude
                      </span>
                      <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                        {coords ? coords.latitude.toFixed(6) : '—'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#070B14] border border-white/[0.08]">
                      <span className="text-xs text-slate-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-cyan-400" /> Longitude
                      </span>
                      <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                        {coords ? coords.longitude.toFixed(6) : '—'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#070B14] border border-white/[0.08]">
                      <span className="text-xs text-slate-500 flex items-center gap-1.5">
                        <Gauge className="w-3.5 h-3.5 text-emerald-400" /> Speed
                      </span>
                      <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                        {coords ? `${Math.round(coords.speedKmh || 0)} km/h` : '—'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#070B14] border border-white/[0.08]">
                      <span className="text-xs text-slate-500 flex items-center gap-1.5">
                        <Navigation className="w-3.5 h-3.5 text-cyan-400" /> Heading
                      </span>
                      <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                        {coords ? `${Math.round(coords.heading || 0)}°` : '—'}
                      </p>
                    </div>
                  </div>

                  {nearestStopInfo && (
                    <div className="mt-3 p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-between text-xs text-cyan-200 tabular-nums">
                      <span className="truncate">
                        Next / Nearest: <strong>{nearestStopInfo.stop.name}</strong>
                      </span>
                      <span className="font-mono shrink-0 ml-2">
                        {nearestStopInfo.distanceKm.toFixed(2)} km · {nearestStopInfo.etaMinutes} min
                      </span>
                    </div>
                  )}

                  {lastUpdatedAt && (
                    <p className="mt-3 text-center text-xs font-mono text-slate-400 tabular-nums">
                      Last Firestore sync: {new Date(lastUpdatedAt).toLocaleTimeString()}
                    </p>
                  )}
                </div>

                {/* Primary 1-Tap Action Button */}
                <div className="mt-6">
                  {!isRunning ? (
                    <button
                      type="button"
                      onClick={startTrip}
                      className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      <span>Start Trip</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopTrip}
                      className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-rose-500 to-red-500 hover:from-rose-400 hover:to-red-400 text-white font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-lg shadow-rose-500/25 transition-all cursor-pointer"
                    >
                      <Square className="w-5 h-5 fill-current" />
                      <span>Stop Trip</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Live Route & GPS Preview Map */}
              <div className="lg:col-span-7 tp-panel rounded-3xl p-4 flex flex-col min-h-[420px]">
                <div className="flex items-center justify-between px-1 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-white">
                      Live Route & GPS Preview
                    </h2>
                    <p className="text-xs text-slate-400">
                      {selectedRoute
                        ? `${selectedRoute.name} (${selectedRoute.busNumber}) · ${stops.length} stops`
                        : 'Select a route to preview stops'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigateTo('passengers')}
                      className="px-3 py-1.5 rounded-lg bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.08] text-xs font-semibold text-amber-300 cursor-pointer tabular-nums"
                    >
                      Waiting ({waitingPassengers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('stops')}
                      className="px-3 py-1.5 rounded-lg bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.08] text-xs font-semibold text-cyan-300 cursor-pointer"
                    >
                      Stop Timeline
                    </button>
                  </div>
                </div>
                <div className="flex-1 min-h-[360px]">
                  <LeafletMap
                    stops={stops}
                    buses={driverMapBuses}
                    routeColor={isRunning ? '#10B981' : selectedRoute?.color || '#06B6D4'}
                    heightClass="h-full min-h-[360px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 2: REGISTERED PASSENGERS / PICKUP QUEUE */}
      {activeScreen === 'passengers' && (
        <div className="flex-1 transit-grid-bg p-4 sm:p-6 lg:p-8">
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="tp-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-emerald-300 font-semibold">
                  Bus {selectedRoute?.busNumber || profile?.assignedBusNumber || 'Unassigned'} ·{' '}
                  {selectedRoute?.name || 'Select a route'}
                </p>
                <h1 className="font-display text-xl font-bold text-white mt-0.5">
                  Registered Passengers & Pickup Queue
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Real-time list of passengers who registered this bus at their boarding stop.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs tabular-nums">
                <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-300 font-semibold">
                  Waiting: {waitingPassengers.length}
                </div>
                <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 font-semibold">
                  Boarded: {boardedPassengers.length}
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            {/* Waiting for Pickup */}
            <section className="space-y-3">
              <h2 className="font-display text-sm font-bold text-amber-300 uppercase tracking-wider">
                Waiting at Stop ({waitingPassengers.length})
              </h2>

              {waitingPassengers.length === 0 ? (
                <div className="tp-panel rounded-2xl p-8 text-center">
                  <Users className="w-7 h-7 text-slate-500 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-white">No passengers waiting right now</p>
                  <p className="text-xs text-slate-400 mt-1">
                    When a passenger registers your bus from their app, their name and pickup stop appear here instantly.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {waitingPassengers.map((b) => {
                    const pickupStop = stopLookup[b.stopId];
                    const distKm =
                      coords && pickupStop
                        ? haversineDistanceKm(
                            coords.latitude,
                            coords.longitude,
                            pickupStop.latitude,
                            pickupStop.longitude
                          )
                        : null;
                    const etaMin =
                      distKm !== null ? estimateEtaMinutes(distKm, coords?.speedKmh) : null;

                    return (
                      <div
                        key={b.id}
                        className="tp-panel rounded-2xl p-4 border-l-4 border-l-amber-400 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-display text-base font-bold text-white truncate">
                              {b.passengerName}
                            </p>
                            <p className="text-xs text-amber-300 font-medium mt-0.5 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Pickup: {b.stopName}</span>
                            </p>
                            {b.passengerPhone && (
                              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5 tabular-nums">
                                <Phone className="w-3 h-3" />
                                <span>{b.passengerPhone}</span>
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <span className="text-xs font-mono font-bold text-white">
                              {b.seats} seat{b.seats > 1 ? 's' : ''}
                            </span>
                            {distKm !== null && (
                              <p className="text-xs font-mono text-cyan-300 mt-0.5">
                                {distKm.toFixed(2)} km · {etaMin} min
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={bookingActionId === b.id}
                          onClick={() => handlePassengerStatusChange(b.id, 'boarded')}
                          className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {bookingActionId === b.id ? 'Updating...' : 'Mark Passenger Boarded'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* On Board Passengers */}
            {boardedPassengers.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-sm font-bold text-emerald-300 uppercase tracking-wider">
                  On Board ({boardedPassengers.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {boardedPassengers.map((b) => (
                    <div
                      key={b.id}
                      className="tp-panel rounded-2xl p-4 border-l-4 border-l-emerald-400 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-white truncate">
                          {b.passengerName}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          Boarded at: {b.stopName} · {b.seats} seat{b.seats > 1 ? 's' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={bookingActionId === b.id}
                        onClick={() => handlePassengerStatusChange(b.id, 'completed')}
                        className="px-3.5 py-2 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.12] text-xs font-semibold text-cyan-300 shrink-0 cursor-pointer"
                      >
                        {bookingActionId === b.id ? 'Saving...' : 'Complete Drop-off'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Recent History */}
            {completedPassengers.length > 0 && (
              <section className="space-y-2">
                <h2 className="font-display text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Recent Completed / Cancelled ({completedPassengers.length})
                </h2>
                <div className="tp-panel rounded-2xl divide-y divide-white/[0.06]">
                  {completedPassengers.slice(0, 6).map((b) => (
                    <div
                      key={b.id}
                      className="px-4 py-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-200">{b.passengerName}</span>
                        <span className="text-slate-500"> · {b.stopName}</span>
                      </div>
                      <span className="capitalize text-slate-400">{b.status}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* SCREEN 3: ROUTE & STOPS TIMELINE */}
      {activeScreen === 'stops' && (
        <div className="flex-1 transit-grid-bg p-4 sm:p-6 lg:p-8">
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="tp-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-emerald-300 font-semibold">
                  Bus {selectedRoute?.busNumber || profile?.assignedBusNumber || 'Unassigned'}
                </p>
                <h1 className="font-display text-xl font-bold text-white mt-0.5">
                  {selectedRoute?.name || 'Route Stops Timeline'}
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Ordered stops with live distance and waiting passenger alerts.
                </p>
              </div>

              <div className="w-full sm:w-64">
                <select
                  disabled={isRunning}
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-xs text-white disabled:opacity-60 focus:outline-none focus:border-emerald-400"
                >
                  {routes.length === 0 ? (
                    <option value="">No routes available</option>
                  ) : (
                    routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.busNumber})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {stops.length === 0 ? (
              <div className="tp-panel rounded-2xl p-10 text-center">
                <MapPin className="w-8 h-8 text-slate-500 mx-auto mb-3" />
                <p className="text-base font-semibold text-white">No stops on this route</p>
                <p className="text-xs text-slate-400 mt-1">
                  Stops added by the administrator will appear here in sequence.
                </p>
              </div>
            ) : (
              <ol className="space-y-3">
                {stops.map((stop, idx) => {
                  const isNearest = nearestStopInfo?.stop?.id === stop.id;
                  const waitingHere = waitingByStopId[stop.id] || [];
                  const distKm = coords
                    ? haversineDistanceKm(
                        coords.latitude,
                        coords.longitude,
                        stop.latitude,
                        stop.longitude
                      )
                    : null;
                  const etaMin =
                    distKm !== null ? estimateEtaMinutes(distKm, coords?.speedKmh) : null;

                  return (
                    <li
                      key={stop.id}
                      className={`tp-panel rounded-2xl p-4 flex items-center justify-between gap-4 border-l-4 ${
                        waitingHere.length > 0
                          ? 'border-l-amber-400'
                          : isNearest
                          ? 'border-l-emerald-400'
                          : 'border-l-cyan-500/40'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl font-mono font-bold text-xs flex items-center justify-center shrink-0 tabular-nums ${
                            waitingHere.length > 0
                              ? 'bg-amber-400 text-slate-950'
                              : isNearest
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-[#141E33] text-slate-200 border border-white/[0.08]'
                          }`}
                        >
                          {stop.order ?? idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{stop.name}</p>
                          <p className="text-xs font-mono text-slate-500 tabular-nums">
                            {Number(stop.latitude).toFixed(5)}, {Number(stop.longitude).toFixed(5)}
                          </p>
                          {waitingHere.length > 0 && (
                            <p className="text-xs font-semibold text-amber-300 mt-1">
                              {waitingHere.length} waiting:{' '}
                              {waitingHere.map((p) => p.passengerName).join(', ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        {distKm !== null ? (
                          <>
                            <p className="text-sm font-mono font-bold text-emerald-300">
                              {distKm.toFixed(2)} km
                            </p>
                            <p className="text-xs text-slate-400">Est. {etaMin} min</p>
                          </>
                        ) : (
                          <span className="text-xs text-slate-500">Start trip for distance</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      )}

      {/* SCREEN 4: DRIVER PROFILE & BUS SETTINGS */}
      {activeScreen === 'profile' && (
        <div className="flex-1 transit-grid-bg p-4 sm:p-6 lg:p-8">
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="tp-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 font-display font-bold text-xl flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    {profile?.name || user?.displayName || 'Driver Profile'}
                  </h1>
                  <p className="text-sm text-slate-400">{user?.email}</p>
                  <p className="text-xs font-mono text-slate-500 mt-1">
                    Role: <span className="text-emerald-300 capitalize">{profile?.role || role || 'driver'}</span> · Bus:{' '}
                    <span className="text-slate-200">{profile?.assignedBusNumber || 'Unassigned'}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSafeLogout}
                className="px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-xs font-display font-bold text-rose-300 flex items-center gap-2 self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="tp-panel rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-400" />
                <h2 className="font-display text-base font-bold text-white">
                  Driver & Vehicle Details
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
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{profileMsg.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Driver Name
                  </label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="Driver full name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-emerald-400"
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
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                    Assigned Bus #
                  </label>
                  <div className="relative">
                    <Bus className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={profileBusNumber}
                      onChange={(e) => setProfileBusNumber(e.target.value)}
                      placeholder="BUS-104"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={profileBusy}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-60 text-slate-950 font-display font-bold text-xs cursor-pointer"
                >
                  {profileBusy ? 'Saving...' : 'Save Driver Details'}
                </button>
              </div>
            </form>

            <form onSubmit={handleUpdatePassword} className="tp-panel rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                <h2 className="font-display text-base font-bold text-white">
                  Account Password
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Set or update a password so you can sign in on the Driver Login page with email and password.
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
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-emerald-400"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-emerald-400"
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
