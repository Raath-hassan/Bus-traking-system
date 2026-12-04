import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useAuth } from '../context/AuthContext';
import {
  subscribeRoutes,
  subscribeStopsForRoute,
  subscribeRouteBookings,
  updateBookingStatus,
} from '../services/routeService';
import {
  startLocationWatcher,
  publishBusLocation,
  markTripStopped,
} from '../services/locationService';
import { updateOwnProfile, formatAuthError } from '../services/authService';
import { haversineDistanceKm, estimateEtaMinutes } from '../utils/geo';
import { theme } from '../theme/theme';

function formatElapsedDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function DriverScreen() {
  const { user, profile, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('trip'); // 'trip' | 'passengers' | 'stops' | 'profile'
  const [tabHistory, setTabHistory] = useState([]);

  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [stops, setStops] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [bookingActionId, setBookingActionId] = useState('');

  const [isRunning, setIsRunning] = useState(false);
  const [tripStartedAt, setTripStartedAt] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState('');

  // Profile form state
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [busInput, setBusInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });

  const watcherRef = useRef(null);

  useEffect(() => {
    setNameInput(profile?.name || user?.displayName || '');
    setPhoneInput(profile?.phone || '');
    setBusInput(profile?.assignedBusNumber || '');
  }, [profile?.name, profile?.phone, profile?.assignedBusNumber, user?.displayName]);

  const navigateTab = (nextTab) => {
    if (nextTab === activeTab) return;
    setTabHistory((prev) => [...prev, activeTab]);
    setActiveTab(nextTab);
  };

  const handleGoBack = () => {
    if (tabHistory.length > 0) {
      const prevTab = tabHistory[tabHistory.length - 1];
      setTabHistory((prev) => prev.slice(0, -1));
      setActiveTab(prevTab);
    } else if (activeTab !== 'trip') {
      setActiveTab('trip');
    }
  };

  useEffect(() => {
    if (!isRunning) return () => {};
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    const unsub = subscribeRoutes(
      (list) => {
        setRoutes(list);
        if (list.length > 0 && !selectedRouteId) {
          const assigned = list.find((r) => r.assignedDriverId === user?.uid);
          setSelectedRouteId((assigned || list[0]).id);
        }
      },
      (err) => setError(err?.message || 'Unable to load routes.')
    );
    return unsub;
  }, [user?.uid, selectedRouteId]);

  useEffect(() => {
    if (!selectedRouteId) {
      setStops([]);
      setBookings([]);
      return () => {};
    }
    const u1 = subscribeStopsForRoute(
      selectedRouteId,
      setStops,
      (err) => setError(err?.message || 'Unable to load route stops.')
    );
    const u2 = subscribeRouteBookings(
      selectedRouteId,
      setBookings,
      (err) => setError(err?.message || 'Unable to load passenger pickup queue.')
    );
    return () => {
      u1();
      u2();
    };
  }, [selectedRouteId]);

  useEffect(() => {
    return () => {
      if (watcherRef.current) {
        watcherRef.current.remove();
        watcherRef.current = null;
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
    setError('');
    setBookingActionId(bookingId);
    try {
      await updateBookingStatus(bookingId, nextStatus, user?.uid || '');
    } catch (err) {
      setError(err?.message || 'Failed to update passenger status.');
    } finally {
      setBookingActionId('');
    }
  };

  const handleStartTrip = async () => {
    setError('');
    if (!selectedRouteId) {
      setError('No route available. Ask an admin to assign a route.');
      return;
    }

    try {
      const sub = await startLocationWatcher(async (loc) => {
        const { latitude, longitude, speed, heading } = loc.coords;
        const speedKmh = speed && speed > 0 ? speed * 3.6 : 0;
        const cleanHeading = heading && heading >= 0 ? heading : 0;
        setCoords({ latitude, longitude, speedKmh, heading: cleanHeading });
        try {
          await publishBusLocation({
            driverId: user.uid,
            routeId: selectedRouteId,
            latitude,
            longitude,
            speedKmh,
            heading: cleanHeading,
            busNumber: selectedRoute?.busNumber || profile?.assignedBusNumber || 'BUS',
            driverName: profile?.name || 'Driver',
          });
        } catch (writeErr) {
          setError(writeErr?.message || 'Network error while updating bus location.');
        }
      });

      watcherRef.current = sub;
      const started = Date.now();
      setIsRunning(true);
      setTripStartedAt(started);
      setNowTick(started);
    } catch (permErr) {
      setIsRunning(false);
      setTripStartedAt(null);
      setError(permErr?.message || 'Could not start GPS tracking.');
    }
  };

  const handleStopTrip = async () => {
    if (watcherRef.current) {
      watcherRef.current.remove();
      watcherRef.current = null;
    }
    setIsRunning(false);
    setTripStartedAt(null);
    try {
      await markTripStopped(user.uid, selectedRouteId);
    } catch (err) {
      setError(err?.message || 'Failed to mark trip stopped.');
    }
  };

  const handleLogout = async () => {
    if (isRunning) {
      await handleStopTrip();
    }
    await logout();
  };

  const handleSaveProfile = async () => {
    setProfileFeedback({ type: '', text: '' });
    if (!nameInput.trim()) {
      setProfileFeedback({ type: 'error', text: 'Driver name is required.' });
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnProfile({
        name: nameInput,
        phone: phoneInput,
        assignedBusNumber: busInput,
        role: profile?.role || 'driver',
      });
      setProfileFeedback({ type: 'success', text: 'Driver profile updated in Firebase.' });
    } catch (err) {
      setProfileFeedback({ type: 'error', text: formatAuthError(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {activeTab !== 'trip' || tabHistory.length > 0 ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={handleGoBack}
              accessibilityLabel="Back to previous screen"
            >
              <Text style={styles.backText}>← Back</Text>
            </TouchableOpacity>
          ) : null}
          <View>
            <Text style={styles.headerTitle}>
              {activeTab === 'trip'
                ? 'Driver Console'
                : activeTab === 'passengers'
                ? 'Registered Passengers'
                : activeTab === 'stops'
                ? 'Route Stops'
                : 'Driver Profile'}
            </Text>
            <Text style={styles.headerSub}>
              {profile?.name || 'Driver'} ·{' '}
              {selectedRoute?.busNumber || profile?.assignedBusNumber || 'Bus'}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* TAB 1: TRIP CONSOLE */}
      {activeTab === 'trip' && (
        <ScrollView style={styles.scrollBody} contentContainerStyle={styles.body}>
          {waitingPassengers.length > 0 ? (
            <TouchableOpacity
              style={styles.pickupAlertCard}
              onPress={() => navigateTab('passengers')}
            >
              <Text style={styles.pickupAlertTitle}>
                {waitingPassengers.length} Passenger(s) Waiting for Pickup
              </Text>
              <Text style={styles.pickupAlertSub}>
                Next: {waitingPassengers[0].passengerName} at {waitingPassengers[0].stopName} — Tap to view
              </Text>
            </TouchableOpacity>
          ) : null}

          <View
            style={[
              styles.busBadge,
              isRunning ? styles.busBadgeRunning : styles.busBadgeStopped,
            ]}
          >
            <Text style={styles.busIconText}>BUS</Text>
            <Text style={styles.statusText}>
              {isRunning ? 'TRIP RUNNING' : 'TRIP STOPPED'}
            </Text>
            {isRunning && tripStartedAt ? (
              <Text style={styles.timerText}>
                Duration: {formatElapsedDuration(nowTick - tripStartedAt)}
              </Text>
            ) : null}
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.pickerBox}>
            <Text style={styles.label}>Active Route</Text>
            <Picker
              enabled={!isRunning}
              selectedValue={selectedRouteId}
              onValueChange={(val) => setSelectedRouteId(val)}
              dropdownIconColor={theme.colors.textPrimary}
              style={styles.picker}
            >
              {routes.length === 0 ? (
                <Picker.Item label="No routes configured" value="" />
              ) : (
                routes.map((r) => (
                  <Picker.Item
                    key={r.id}
                    label={`${r.name} (${r.busNumber})`}
                    value={r.id}
                  />
                ))
              )}
            </Picker>
          </View>

          <View style={styles.coordsRow}>
            <View style={styles.coordCard}>
              <Text style={styles.coordLabel}>Latitude</Text>
              <Text style={styles.coordValue}>
                {coords ? coords.latitude.toFixed(6) : '—'}
              </Text>
            </View>
            <View style={styles.coordCard}>
              <Text style={styles.coordLabel}>Longitude</Text>
              <Text style={styles.coordValue}>
                {coords ? coords.longitude.toFixed(6) : '—'}
              </Text>
            </View>
          </View>

          <View style={styles.coordsRow}>
            <View style={styles.coordCard}>
              <Text style={styles.coordLabel}>Speed</Text>
              <Text style={styles.coordValue}>
                {coords ? `${Math.round(coords.speedKmh || 0)} km/h` : '—'}
              </Text>
            </View>
            <View style={styles.coordCard}>
              <Text style={styles.coordLabel}>Heading</Text>
              <Text style={styles.coordValue}>
                {coords ? `${Math.round(coords.heading || 0)}°` : '—'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.mainActionBtn,
              isRunning ? styles.stopBtn : styles.startBtn,
            ]}
            onPress={isRunning ? handleStopTrip : handleStartTrip}
          >
            <Text style={styles.mainActionText}>
              {isRunning ? 'STOP TRIP' : 'START TRIP'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* TAB 2: REGISTERED PASSENGERS */}
      {activeTab === 'passengers' && (
        <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
          <View style={styles.routeSummaryCard}>
            <Text style={styles.routeBusNum}>
              Waiting: {waitingPassengers.length} · On Board: {boardedPassengers.length}
            </Text>
            <Text style={styles.routeName}>{selectedRoute?.name || 'Active Route'}</Text>
            <Text style={styles.routeMeta}>
              Confirm passengers below as they board or get dropped off.
            </Text>
          </View>

          {waitingPassengers.length === 0 && boardedPassengers.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No passengers registered yet</Text>
              <Text style={styles.emptySub}>
                When a passenger books this bus, their pickup stop appears here immediately.
              </Text>
            </View>
          ) : null}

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
            return (
              <View key={b.id} style={styles.passengerCard}>
                <Text style={styles.passengerName}>{b.passengerName}</Text>
                <Text style={styles.passengerStop}>
                  Pickup Stop: {b.stopName} · {b.seats} seat(s)
                </Text>
                {b.passengerPhone ? (
                  <Text style={styles.passengerMeta}>Phone: {b.passengerPhone}</Text>
                ) : null}
                {distKm !== null ? (
                  <Text style={styles.passengerDist}>
                    {distKm.toFixed(2)} km away from your bus
                  </Text>
                ) : null}
                <TouchableOpacity
                  style={styles.boardBtn}
                  disabled={bookingActionId === b.id}
                  onPress={() => handlePassengerStatusChange(b.id, 'boarded')}
                >
                  <Text style={styles.boardBtnText}>
                    {bookingActionId === b.id ? 'Updating...' : 'Mark Passenger Boarded'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}

          {boardedPassengers.map((b) => (
            <View key={b.id} style={styles.boardedCard}>
              <Text style={styles.passengerName}>{b.passengerName} (On Board)</Text>
              <Text style={styles.passengerMeta}>
                Boarded at: {b.stopName} · {b.seats} seat(s)
              </Text>
              <TouchableOpacity
                style={styles.completeBtn}
                disabled={bookingActionId === b.id}
                onPress={() => handlePassengerStatusChange(b.id, 'completed')}
              >
                <Text style={styles.completeBtnText}>
                  {bookingActionId === b.id ? 'Saving...' : 'Complete Drop-off'}
                </Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}

      {/* TAB 3: ROUTE STOPS */}
      {activeTab === 'stops' && (
        <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
          <View style={styles.routeSummaryCard}>
            <Text style={styles.routeBusNum}>
              Bus {selectedRoute?.busNumber || profile?.assignedBusNumber || 'Unassigned'}
            </Text>
            <Text style={styles.routeName}>
              {selectedRoute?.name || 'No route selected'}
            </Text>
            <Text style={styles.routeMeta}>
              {stops.length} scheduled stops on this route
            </Text>
          </View>

          {stops.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No stops added yet</Text>
              <Text style={styles.emptySub}>
                Stops configured by the administrator will appear here.
              </Text>
            </View>
          ) : (
            stops.map((stop, idx) => {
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
                <View key={stop.id} style={styles.stopCard}>
                  <View
                    style={[
                      styles.stopIndexBadge,
                      waitingHere.length > 0 && styles.stopIndexWaiting,
                    ]}
                  >
                    <Text
                      style={[
                        styles.stopIndexText,
                        waitingHere.length > 0 && styles.stopIndexTextWaiting,
                      ]}
                    >
                      {stop.order ?? idx + 1}
                    </Text>
                  </View>
                  <View style={styles.stopInfo}>
                    <Text style={styles.stopName}>{stop.name}</Text>
                    <Text style={styles.stopCoords}>
                      {Number(stop.latitude).toFixed(4)}, {Number(stop.longitude).toFixed(4)}
                    </Text>
                    {waitingHere.length > 0 ? (
                      <Text style={styles.waitingTag}>
                        {waitingHere.length} waiting: {waitingHere.map((p) => p.passengerName).join(', ')}
                      </Text>
                    ) : null}
                  </View>
                  {distKm !== null ? (
                    <View style={styles.stopEtaCol}>
                      <Text style={styles.stopDist}>{distKm.toFixed(2)} km</Text>
                      <Text style={styles.stopEta}>{etaMin} min</Text>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* TAB 4: DRIVER PROFILE */}
      {activeTab === 'profile' && (
        <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
          <View style={styles.profileCard}>
            <Text style={styles.profileName}>
              {profile?.name || user?.displayName || 'Driver'}
            </Text>
            <Text style={styles.profileEmail}>{user?.email}</Text>
            <Text style={styles.profileUid}>
              Role: {profile?.role || 'driver'} · UID: {user?.uid?.slice(0, 12)}...
            </Text>
          </View>

          {profileFeedback.text ? (
            <View
              style={[
                styles.feedbackBox,
                profileFeedback.type === 'success'
                  ? styles.feedbackSuccess
                  : styles.feedbackError,
              ]}
            >
              <Text style={styles.feedbackText}>{profileFeedback.text}</Text>
            </View>
          ) : null}

          <View style={styles.formCard}>
            <Text style={styles.formLabel}>Driver Name</Text>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              placeholder="Enter full name"
              placeholderTextColor={theme.colors.textMuted}
              style={styles.formInput}
            />

            <Text style={styles.formLabel}>Phone Number</Text>
            <TextInput
              value={phoneInput}
              onChangeText={setPhoneInput}
              placeholder="+92 300 0000000"
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="phone-pad"
              style={styles.formInput}
            />

            <Text style={styles.formLabel}>Assigned Bus Number</Text>
            <TextInput
              value={busInput}
              onChangeText={setBusInput}
              placeholder="BUS-104"
              placeholderTextColor={theme.colors.textMuted}
              style={styles.formInput}
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveProfile}
              disabled={savingProfile}
            >
              {savingProfile ? (
                <ActivityIndicator color="#04101D" />
              ) : (
                <Text style={styles.saveBtnText}>Save Driver Details</Text>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.profileLogoutBtn} onPress={handleLogout}>
            <Text style={styles.profileLogoutText}>Sign Out of Driver Account</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Fixed Bottom Tab Bar */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'trip' && styles.tabItemActive]}
          onPress={() => navigateTab('trip')}
        >
          <Text style={[styles.tabText, activeTab === 'trip' && styles.tabTextActive]}>
            Trip
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'passengers' && styles.tabItemActive]}
          onPress={() => navigateTab('passengers')}
        >
          <Text style={[styles.tabText, activeTab === 'passengers' && styles.tabTextActive]}>
            Riders ({waitingPassengers.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'stops' && styles.tabItemActive]}
          onPress={() => navigateTab('stops')}
        >
          <Text style={[styles.tabText, activeTab === 'stops' && styles.tabTextActive]}>
            Stops ({stops.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'profile' && styles.tabItemActive]}
          onPress={() => navigateTab('profile')}
        >
          <Text style={[styles.tabText, activeTab === 'profile' && styles.tabTextActive]}>
            Profile
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: 8,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  backBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  backText: { color: theme.colors.textPrimary, fontWeight: '700', fontSize: 13 },
  headerTitle: { ...theme.typography.h2, fontSize: 18 },
  headerSub: { ...theme.typography.caption, marginTop: 2 },
  logoutBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.radius.sm,
  },
  logoutText: { color: theme.colors.textPrimary, fontWeight: '600', fontSize: 13 },
  scrollBody: { flex: 1 },
  body: { padding: theme.spacing.lg, justifyContent: 'center' },
  scrollContent: { padding: 16, gap: 12 },
  pickupAlertCard: {
    backgroundColor: 'rgba(245,158,11,0.14)',
    borderWidth: 1,
    borderColor: theme.colors.warning,
    borderRadius: theme.radius.lg,
    padding: 14,
    marginBottom: 14,
  },
  pickupAlertTitle: { color: '#FDE68A', fontWeight: '800', fontSize: 14 },
  pickupAlertSub: { color: theme.colors.textPrimary, fontSize: 12, marginTop: 4 },
  busBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    borderRadius: theme.radius.xl,
    borderWidth: 2,
    marginBottom: theme.spacing.lg,
  },
  busBadgeRunning: {
    backgroundColor: 'rgba(16,185,129,0.14)',
    borderColor: theme.colors.success,
  },
  busBadgeStopped: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
  },
  busIconText: {
    fontSize: 28,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginBottom: 6,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    letterSpacing: 1,
  },
  timerText: {
    color: theme.colors.success,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  pickerBox: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    marginBottom: theme.spacing.md,
  },
  label: { ...theme.typography.caption, marginTop: 10 },
  picker: { color: theme.colors.textPrimary },
  coordsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  coordCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
  },
  coordLabel: { ...theme.typography.caption },
  coordValue: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  mainActionBtn: {
    minHeight: 56,
    marginTop: 8,
    paddingVertical: 18,
    borderRadius: theme.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtn: { backgroundColor: theme.colors.success },
  stopBtn: { backgroundColor: theme.colors.danger },
  mainActionText: { color: theme.colors.white, fontSize: 18, fontWeight: '800' },
  passengerCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.warning,
    borderRadius: theme.radius.lg,
    padding: 16,
    gap: 6,
  },
  boardedCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.success,
    borderRadius: theme.radius.lg,
    padding: 16,
    gap: 6,
  },
  passengerName: { color: theme.colors.textPrimary, fontSize: 16, fontWeight: '700' },
  passengerStop: { color: '#FDE68A', fontSize: 13, fontWeight: '600' },
  passengerMeta: { color: theme.colors.textSecondary, fontSize: 12 },
  passengerDist: {
    color: theme.colors.primary,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  boardBtn: {
    minHeight: 46,
    marginTop: 6,
    backgroundColor: theme.colors.success,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardBtnText: { color: '#04101D', fontWeight: '800', fontSize: 13 },
  completeBtn: {
    minHeight: 44,
    marginTop: 6,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeBtnText: { color: theme.colors.primary, fontWeight: '700', fontSize: 13 },
  routeSummaryCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 16,
  },
  routeBusNum: { color: theme.colors.success, fontSize: 12, fontWeight: '700' },
  routeName: { color: theme.colors.textPrimary, fontSize: 17, fontWeight: '700', marginTop: 2 },
  routeMeta: { color: theme.colors.textSecondary, fontSize: 12, marginTop: 4 },
  stopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 14,
    gap: 12,
  },
  stopIndexBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopIndexWaiting: {
    backgroundColor: theme.colors.warning,
    borderColor: theme.colors.warning,
  },
  stopIndexText: {
    color: theme.colors.textPrimary,
    fontWeight: '700',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  stopIndexTextWaiting: { color: '#04101D' },
  stopInfo: { flex: 1 },
  stopName: { color: theme.colors.textPrimary, fontWeight: '600', fontSize: 14 },
  stopCoords: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  waitingTag: { color: '#FDE68A', fontSize: 12, fontWeight: '700', marginTop: 4 },
  stopEtaCol: { alignItems: 'flex-end' },
  stopDist: {
    color: theme.colors.success,
    fontWeight: '700',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  stopEta: { color: theme.colors.textSecondary, fontSize: 11, fontVariant: ['tabular-nums'] },
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 24,
    alignItems: 'center',
  },
  emptyTitle: { color: theme.colors.textPrimary, fontWeight: '700', fontSize: 15 },
  emptySub: { color: theme.colors.textSecondary, fontSize: 12, marginTop: 4, textAlign: 'center' },
  profileCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 16,
  },
  profileName: { color: theme.colors.textPrimary, fontSize: 18, fontWeight: '700' },
  profileEmail: { color: theme.colors.textSecondary, fontSize: 13, marginTop: 2 },
  profileUid: { color: theme.colors.textMuted, fontSize: 12, marginTop: 6 },
  formCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 16,
    gap: 10,
  },
  formLabel: { color: theme.colors.textSecondary, fontSize: 12, fontWeight: '600' },
  formInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.colors.textPrimary,
    fontSize: 14,
  },
  saveBtn: {
    minHeight: 48,
    marginTop: 6,
    backgroundColor: theme.colors.success,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: '#04101D', fontWeight: '800', fontSize: 14 },
  profileLogoutBtn: {
    minHeight: 48,
    backgroundColor: 'rgba(244,63,94,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileLogoutText: { color: '#FDA4AF', fontWeight: '700', fontSize: 14 },
  feedbackBox: { padding: 12, borderRadius: theme.radius.md, borderWidth: 1 },
  feedbackSuccess: {
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderColor: 'rgba(16,185,129,0.35)',
  },
  feedbackError: {
    backgroundColor: 'rgba(244,63,94,0.12)',
    borderColor: 'rgba(244,63,94,0.35)',
  },
  feedbackText: { color: theme.colors.textPrimary, fontSize: 12 },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemActive: {
    backgroundColor: 'rgba(16,185,129,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.35)',
  },
  tabText: { color: theme.colors.textSecondary, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: theme.colors.success, fontWeight: '700' },
  errorText: {
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderColor: 'rgba(239,68,68,0.35)',
    borderWidth: 1,
    color: '#FCA5A5',
    padding: 12,
    borderRadius: theme.radius.md,
    fontSize: 13,
    marginBottom: 14,
  },
});
