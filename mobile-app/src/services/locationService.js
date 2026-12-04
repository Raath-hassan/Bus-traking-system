import * as Location from 'expo-location';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Request foreground GPS permission and verify device Location Services are enabled.
 */
export async function ensureLocationAccess() {
  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    throw new Error('Location services (GPS) are turned off. Please enable GPS in Android settings.');
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Location permission denied. TransitPulse needs location access while a trip is running.');
  }
  return true;
}

/**
 * Write active GPS coordinates to bus_locations/{driverId}.
 */
export async function publishBusLocation({
  driverId,
  routeId,
  latitude,
  longitude,
  speedKmh = 0,
  heading = 0,
  busNumber = '',
  driverName = '',
}) {
  await setDoc(
    doc(db, 'bus_locations', driverId),
    {
      driverId,
      routeId,
      latitude: Number(latitude),
      longitude: Number(longitude),
      timestamp: Date.now(),
      isActive: true,
      speedKmh: Number(speedKmh) || 0,
      heading: Number(heading) || 0,
      busNumber: (busNumber || '').slice(0, 40),
      driverName: (driverName || '').slice(0, 120),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Mark trip inactive when driver stops sharing.
 */
export async function markTripStopped(driverId, routeId = '') {
  await setDoc(
    doc(db, 'bus_locations', driverId),
    {
      driverId,
      routeId,
      latitude: 0,
      longitude: 0,
      timestamp: Date.now(),
      isActive: false,
      speedKmh: 0,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Subscribe to continuous foreground GPS updates (~5s or ~5m).
 */
export async function startLocationWatcher(onPosition) {
  await ensureLocationAccess();
  return Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 5000,
      distanceInterval: 5,
    },
    onPosition
  );
}
