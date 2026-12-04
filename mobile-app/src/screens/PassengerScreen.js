import React, { useEffect, useMemo, useState } from 'react';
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
  subscribeAllStops,
  subscribeRouteBusLocation,
  subscribeActiveBusLocations,
  subscribePassengerBookings,
  createBusBooking,
  cancelBusBooking,
} from '../services/routeService';
import { updateOwnProfile, formatAuthError } from '../services/authService';
import BusMap from '../components/BusMap';
import { findNearestStopEta, isBusLocationFresh } from '../utils/geo';
import { theme } from '../theme/theme';

export default function PassengerScreen() {
  const { user, profile, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('map'); // 'map' | 'routes' | 'rides' | 'profile'
  const [tabHistory, setTabHistory] = useState([]);

  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [stops, setStops] = useState([]);
  const [allStops, setAllStops] = useState([]);
  const [rawBuses, setRawBuses] = useState([]);
  const [allActiveBuses, setAllActiveBuses] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [selectedStopId, setSelectedStopId] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMsg, setBookingMsg] = useState({ type: '', text: '' });

  const [searchQuery, setSearchQuery] = useState('');
  const [nowTick, setNowTick] = useState(Date.now());
  const [error, setError] = useState('');

  // Profile form state
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    setNameInput(profile?.name || user?.displayName || '');
    setPhoneInput(profile?.phone || '');
  }, [profile?.name, profile?.phone, user?.displayName]);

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
    } else if (activeTab !== 'map') {
      setActiveTab('map');
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 2000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubRoutes = subscribeRoutes(
      (list) => {
        setRoutes(list);
        if (list.length > 0 && !selectedRouteId) {
          setSelectedRouteId(list[0].id);
        }
      },
      (err) => setError(err?.message || 'Unable to load routes.')
    );
    const unsubAllStops = subscribeAllStops(
      setAllStops,
      (err) => setError(err?.message || 'Unable to load stops.')
    );
    const unsubActiveBuses = subscribeActiveBusLocations(
      setAllActiveBuses,
      (err) => setError(err?.message || 'Unable to load active buses.')
    );
    const unsubBookings = subscribePassengerBookings(
      user?.uid,
      setBookings,
      (err) => setError(err?.message || 'Unable to load your rides.')
    );
    return () => {
      unsubRoutes();
      unsubAllStops();
      unsubActiveBuses();
      unsubBookings();
    };
  }, [selectedRouteId, user?.uid]);

  useEffect(() => {
    if (!selectedRouteId) {
      setStops([]);
      setRawBuses([]);
      setSelectedStopId('');
      return () => {};
    }
    const u1 = subscribeStopsForRoute(selectedRouteId, (list) => {
      setStops(list);
      setSelectedStopId((prev) =>
        list.some((s) => s.id === prev) ? prev : list[0]?.id || ''
      );
    });
    const u2 = subscribeRouteBusLocation(
      selectedRouteId,
      setRawBuses,
      (err) => setError(err?.message || 'Unable to track bus.')
    );
    return () => {
      u1();
      u2();
    };
  }, [selectedRouteId]);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || null,
    [routes, selectedRouteId]
  );

  const activeBus = useMemo(
    () => rawBuses.find((b) => isBusLocationFresh(b, nowTick)) || null,
    [rawBuses, nowTick]
  );

  const etaInfo = useMemo(
    () => (activeBus ? findNearestStopEta(activeBus, stops) : null),
    [activeBus, stops]
  );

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

  const activeBookingForRoute = useMemo(
    () => activeBookings.find((b) => b.routeId === selectedRouteId) || null,
    [activeBookings, selectedRouteId]
  );

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter((r) => {
      const routeStops = stopsByRouteId[r.id] || [];
      const matchesMeta =
        (r.name || '').toLowerCase().includes(q) ||
        (r.busNumber || '').toLowerCase().includes(q);
      const matchesStop = routeStops.some((s) =>
        (s.name || '').toLowerCase().includes(q)
      );
      return matchesMeta || matchesStop;
    });
  }, [routes, stopsByRouteId, searchQuery]);

  const handleTrackRoute = (routeId) => {
    setSelectedRouteId(routeId);
    navigateTab('map');
  };

  const handleRegisterBus = async (overrideRoute = null, overrideStop = null) => {
    setBookingMsg({ type: '', text: '' });
    if (!user?.uid) return;
    const targetRoute = overrideRoute || selectedRoute;
    if (!targetRoute) return;

    const routeStops = stopsByRouteId[targetRoute.id] || stops;
    const targetStop =
      overrideStop ||
      routeStops.find((s) => s.id === selectedStopId) ||
      routeStops[0];

    if (!targetStop) {
      setBookingMsg({ type: 'error', text: 'No pickup stops available on this route.' });
      return;
    }

    if (activeBookings.some((b) => b.routeId === targetRoute.id)) {
      setBookingMsg({ type: 'error', text: 'You already have an active booking on this bus.' });
      return;
    }

    const liveBusForRoute = freshBusByRouteId[targetRoute.id] || activeBus;
    setBookingBusy(true);
    try {
      await createBusBooking({
        passengerId: user.uid,
        passengerName: profile?.name || user.displayName || 'Passenger',
        passengerPhone: profile?.phone || '',
        routeId: targetRoute.id,
        routeName: targetRoute.name,
        busNumber: liveBusForRoute?.busNumber || targetRoute.busNumber,
        driverId: liveBusForRoute?.driverId || targetRoute.assignedDriverId || '',
        stopId: targetStop.id,
        stopName: targetStop.name,
        seats: 1,
      });
      setBookingMsg({
        type: 'success',
        text: `Bus ${targetRoute.busNumber} registered at ${targetStop.name}. Driver notified!`,
      });
    } catch (err) {
      setBookingMsg({ type: 'error', text: err?.message || 'Could not register bus.' });
    } finally {
      setBookingBusy(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await cancelBusBooking(bookingId);
      setBookingMsg({ type: 'success', text: 'Registration cancelled.' });
    } catch (err) {
      setBookingMsg({ type: 'error', text: err?.message || 'Failed to cancel registration.' });
    }
  };

  const handleSaveProfile = async () => {
    setProfileFeedback({ type: '', text: '' });
    if (!nameInput.trim()) {
      setProfileFeedback({ type: 'error', text: 'Full name is required.' });
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnProfile({
        name: nameInput,
        phone: phoneInput,
        role: profile?.role || 'passenger',
      });
      setProfileFeedback({ type: 'success', text: 'Profile updated in Firebase.' });
    } catch (err) {
      setProfileFeedback({ type: 'error', text: formatAuthError(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        {activeTab !== 'map' || tabHistory.length > 0 ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={handleGoBack}
            accessibilityLabel="Back to previous screen"
          >
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
        ) : null}

        {activeTab === 'map' ? (
          <View style={styles.pickerWrap}>
            <Picker
              selectedValue={selectedRouteId}
              onValueChange={(val) => setSelectedRouteId(val)}
              dropdownIconColor={theme.colors.textPrimary}
              style={styles.picker}
            >
              {routes.length === 0 ? (
                <Picker.Item label="No routes available" value="" />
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
        ) : (
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>
              {activeTab === 'routes'
                ? 'Find Bus / Routes'
                : activeTab === 'rides'
                ? 'My Registered Buses'
                : 'Passenger Profile'}
            </Text>
          </View>
        )}

        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* TAB 1: LIVE MAP + QUICK REGISTER */}
      {activeTab === 'map' && (
        <View style={styles.mapContainer}>
          <BusMap bus={activeBus} stops={stops} />

          <View style={styles.mapOverlayBottom}>
            {activeBus && etaInfo ? (
              <View style={styles.etaBanner}>
                <Text style={styles.etaTitle}>
                  Est. {etaInfo.etaMinutes} min to {etaInfo.stop.name}
                </Text>
                <Text style={styles.etaSub}>
                  {etaInfo.distanceKm.toFixed(2)} km · {Math.round(activeBus.speedKmh || 0)} km/h · Bus{' '}
                  {activeBus.busNumber}
                </Text>
              </View>
            ) : selectedRouteId ? (
              <View style={styles.inactiveBanner}>
                <Text style={styles.inactiveTitle}>
                  No bus running on this route right now
                </Text>
                <Text style={styles.inactiveSub}>
                  Register your stop below so the driver sees your pickup request.
                </Text>
              </View>
            ) : null}

            {selectedRoute && stops.length > 0 ? (
              <View style={styles.quickBookCard}>
                {bookingMsg.text ? (
                  <Text style={styles.quickBookNote}>{bookingMsg.text}</Text>
                ) : null}

                {activeBookingForRoute ? (
                  <View style={styles.bookedRow}>
                    <View style={styles.bookedInfo}>
                      <Text style={styles.bookedTitle}>
                        {activeBookingForRoute.status === 'boarded'
                          ? 'Boarded (Driver Confirmed)'
                          : 'Waiting at Stop · Driver Notified'}
                      </Text>
                      <Text style={styles.bookedSub}>
                        Pickup: {activeBookingForRoute.stopName}
                      </Text>
                    </View>
                    {activeBookingForRoute.status === 'waiting' ? (
                      <TouchableOpacity
                        style={styles.cancelChip}
                        onPress={() => handleCancelBooking(activeBookingForRoute.id)}
                      >
                        <Text style={styles.cancelChipText}>Cancel</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : (
                  <View style={styles.bookControlsRow}>
                    <View style={styles.stopPickerWrap}>
                      <Picker
                        selectedValue={selectedStopId}
                        onValueChange={(val) => setSelectedStopId(val)}
                        dropdownIconColor={theme.colors.textPrimary}
                        style={styles.picker}
                      >
                        {stops.map((s) => (
                          <Picker.Item key={s.id} label={s.name} value={s.id} />
                        ))}
                      </Picker>
                    </View>
                    <TouchableOpacity
                      style={styles.bookActionBtn}
                      disabled={bookingBusy}
                      onPress={() => handleRegisterBus()}
                    >
                      <Text style={styles.bookActionText}>
                        {bookingBusy ? '...' : 'Register Bus'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : null}
          </View>
        </View>
      )}

      {/* TAB 2: FIND BUS / ROUTES */}
      {activeTab === 'routes' && (
        <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by stop name, route, or bus #..."
            placeholderTextColor={theme.colors.textMuted}
            style={styles.searchInput}
          />

          {bookingMsg.text ? (
            <View
              style={[
                styles.feedbackBox,
                bookingMsg.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
              ]}
            >
              <Text style={styles.feedbackText}>{bookingMsg.text}</Text>
            </View>
          ) : null}

          {filteredRoutes.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No matching buses found</Text>
              <Text style={styles.emptySub}>Try another stop name or clear the search filter.</Text>
            </View>
          ) : (
            filteredRoutes.map((route) => {
              const routeStops = stopsByRouteId[route.id] || [];
              const liveBus = freshBusByRouteId[route.id] || null;
              const isBooked = activeBookings.some((b) => b.routeId === route.id);
              const matchedStop = searchQuery.trim()
                ? routeStops.find((s) =>
                    (s.name || '').toLowerCase().includes(searchQuery.trim().toLowerCase())
                  )
                : null;

              return (
                <View key={route.id} style={styles.routeCard}>
                  <View style={styles.routeCardTop}>
                    <View style={styles.routeInfo}>
                      <Text style={styles.routeBusNum}>Bus {route.busNumber}</Text>
                      <Text style={styles.routeName}>{route.name}</Text>
                      <Text style={styles.routeMeta}>
                        {routeStops.length} stops ·{' '}
                        {liveBus
                          ? `Running (${Math.round(liveBus.speedKmh || 0)} km/h)`
                          : 'Idle / Scheduled'}
                      </Text>
                      {matchedStop ? (
                        <Text style={styles.matchedStopText}>
                          Serves stop: {matchedStop.name}
                        </Text>
                      ) : null}
                    </View>
                    <View
                      style={[
                        styles.statusDot,
                        liveBus ? styles.statusDotLive : styles.statusDotIdle,
                      ]}
                    />
                  </View>

                  <View style={styles.routeBtnRow}>
                    <TouchableOpacity
                      style={styles.mapSecondaryBtn}
                      onPress={() => handleTrackRoute(route.id)}
                    >
                      <Text style={styles.mapSecondaryText}>Live Map</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.trackBtn}
                      disabled={isBooked || bookingBusy || routeStops.length === 0}
                      onPress={() =>
                        isBooked
                          ? navigateTab('rides')
                          : handleRegisterBus(route, matchedStop || routeStops[0])
                      }
                    >
                      <Text style={styles.trackBtnText}>
                        {isBooked ? 'Registered' : 'Register Bus'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* TAB 3: MY RIDES */}
      {activeTab === 'rides' && (
        <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
          {bookings.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No bus registrations yet</Text>
              <Text style={styles.emptySub}>
                Select a pickup stop on Live Map or Find Bus to notify the driver.
              </Text>
            </View>
          ) : (
            bookings.map((b) => (
              <View key={b.id} style={styles.routeCard}>
                <View style={styles.routeInfo}>
                  <Text style={styles.routeBusNum}>Bus {b.busNumber}</Text>
                  <Text style={styles.routeName}>{b.routeName || 'Transit Route'}</Text>
                  <Text style={styles.routeMeta}>
                    Pickup: {b.stopName} · Status: {b.status.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.routeBtnRow}>
                  <TouchableOpacity
                    style={styles.mapSecondaryBtn}
                    onPress={() => handleTrackRoute(b.routeId)}
                  >
                    <Text style={styles.mapSecondaryText}>Track Bus</Text>
                  </TouchableOpacity>
                  {b.status === 'waiting' ? (
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => handleCancelBooking(b.id)}
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* TAB 4: PASSENGER PROFILE */}
      {activeTab === 'profile' && (
        <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
          <View style={styles.profileCard}>
            <Text style={styles.profileName}>
              {profile?.name || user?.displayName || 'Passenger'}
            </Text>
            <Text style={styles.profileEmail}>{user?.email}</Text>
            <Text style={styles.profileUid}>
              Role: {profile?.role || 'passenger'} · UID: {user?.uid?.slice(0, 12)}...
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
            <Text style={styles.formLabel}>Full Name</Text>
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

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveProfile}
              disabled={savingProfile}
            >
              {savingProfile ? (
                <ActivityIndicator color="#04101D" />
              ) : (
                <Text style={styles.saveBtnText}>Save Profile</Text>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.profileLogoutBtn} onPress={logout}>
            <Text style={styles.profileLogoutText}>Sign Out of Passenger Account</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Fixed Bottom Tab Bar */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'map' && styles.tabItemActive]}
          onPress={() => navigateTab('map')}
        >
          <Text style={[styles.tabText, activeTab === 'map' && styles.tabTextActive]}>
            Map
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'routes' && styles.tabItemActive]}
          onPress={() => navigateTab('routes')}
        >
          <Text style={[styles.tabText, activeTab === 'routes' && styles.tabTextActive]}>
            Find Bus
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'rides' && styles.tabItemActive]}
          onPress={() => navigateTab('rides')}
        >
          <Text style={[styles.tabText, activeTab === 'rides' && styles.tabTextActive]}>
            Rides ({activeBookings.length})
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 8,
  },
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
  headerTitleWrap: { flex: 1, paddingHorizontal: 4 },
  headerTitle: { ...theme.typography.h2, fontSize: 17 },
  pickerWrap: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  picker: { color: theme.colors.textPrimary },
  logoutBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.radius.md,
  },
  logoutText: { color: theme.colors.textPrimary, fontWeight: '600', fontSize: 13 },
  mapContainer: { flex: 1, position: 'relative' },
  mapOverlayBottom: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    gap: 8,
  },
  inactiveBanner: {
    backgroundColor: 'rgba(15,23,42,0.95)',
    borderWidth: 1,
    borderColor: theme.colors.warning,
    borderRadius: theme.radius.lg,
    padding: 12,
  },
  inactiveTitle: { color: theme.colors.textPrimary, fontWeight: '700', fontSize: 14 },
  inactiveSub: { color: theme.colors.textSecondary, fontSize: 12, marginTop: 2 },
  etaBanner: {
    backgroundColor: 'rgba(15,23,42,0.95)',
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: theme.radius.lg,
    padding: 12,
  },
  etaTitle: { color: theme.colors.textPrimary, fontWeight: '700', fontSize: 14 },
  etaSub: {
    color: theme.colors.primary,
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  quickBookCard: {
    backgroundColor: 'rgba(14,21,37,0.96)',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 10,
    gap: 8,
  },
  quickBookNote: { color: theme.colors.primary, fontSize: 12, fontWeight: '600' },
  bookControlsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stopPickerWrap: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  bookActionBtn: {
    minHeight: 46,
    paddingHorizontal: 14,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookActionText: { color: '#04101D', fontWeight: '800', fontSize: 13 },
  bookedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  bookedInfo: { flex: 1 },
  bookedTitle: { color: theme.colors.success, fontWeight: '700', fontSize: 13 },
  bookedSub: { color: theme.colors.textSecondary, fontSize: 12, marginTop: 2 },
  cancelChip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: theme.radius.md,
    backgroundColor: 'rgba(244,63,94,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
    justifyContent: 'center',
  },
  cancelChipText: { color: '#FDA4AF', fontWeight: '700', fontSize: 12 },
  scrollBody: { flex: 1 },
  scrollContent: { padding: 16, gap: 12 },
  searchInput: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.colors.textPrimary,
    fontSize: 14,
  },
  routeCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    padding: 16,
    gap: 12,
  },
  routeCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  routeInfo: { flex: 1 },
  routeBusNum: { color: theme.colors.primary, fontSize: 12, fontWeight: '700' },
  routeName: { color: theme.colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: 2 },
  routeMeta: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  matchedStopText: { color: theme.colors.primary, fontSize: 12, fontWeight: '600', marginTop: 4 },
  statusDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  statusDotLive: { backgroundColor: theme.colors.success },
  statusDotIdle: { backgroundColor: theme.colors.textMuted },
  routeBtnRow: { flexDirection: 'row', gap: 8 },
  mapSecondaryBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapSecondaryText: { color: theme.colors.textPrimary, fontWeight: '700', fontSize: 13 },
  trackBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackBtnText: { color: '#04101D', fontWeight: '800', fontSize: 13 },
  cancelBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: 'rgba(244,63,94,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.35)',
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { color: '#FDA4AF', fontWeight: '700', fontSize: 13 },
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
    backgroundColor: theme.colors.primary,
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
    backgroundColor: 'rgba(6,182,212,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.35)',
  },
  tabText: { color: theme.colors.textSecondary, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: theme.colors.primary, fontWeight: '700' },
  errorText: {
    backgroundColor: 'rgba(239,68,68,0.14)',
    color: '#FCA5A5',
    padding: 10,
    fontSize: 12,
    textAlign: 'center',
  },
});
