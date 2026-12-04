// Geographic distance, ETA estimation, and freshness utilities

export const STALE_THRESHOLD_MS = 30_000; // 30 seconds staleness threshold
export const ASSUMED_AVG_SPEED_KMH = 28; // Urban transit bus average speed estimate

/**
 * Compute great-circle Haversine distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lon1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lon2 !== 'number'
  ) {
    return 0;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Estimate arrival minutes to a target stop using Haversine distance and assumed speed.
 */
export function estimateEtaMinutes(distanceKm, speedKmh = ASSUMED_AVG_SPEED_KMH) {
  const effectiveSpeed = speedKmh && speedKmh > 5 ? speedKmh : ASSUMED_AVG_SPEED_KMH;
  const hours = distanceKm / effectiveSpeed;
  return Math.max(1, Math.round(hours * 60));
}

/**
 * Find the nearest stop to the current bus coordinates and compute estimated ETA.
 */
export function findNearestStopEta(busLocation, stops = []) {
  if (!busLocation || !Array.isArray(stops) || stops.length === 0) {
    return null;
  }

  let nearest = null;
  let minDistance = Infinity;

  for (const stop of stops) {
    const dist = haversineDistanceKm(
      busLocation.latitude,
      busLocation.longitude,
      stop.latitude,
      stop.longitude
    );
    if (dist < minDistance) {
      minDistance = dist;
      nearest = stop;
    }
  }

  if (!nearest) return null;

  return {
    stop: nearest,
    distanceKm: minDistance,
    etaMinutes: estimateEtaMinutes(minDistance, busLocation.speedKmh),
  };
}

/**
 * Determine whether a bus_locations record is actively running and fresh (< 30s old).
 */
export function isBusLocationFresh(busLocation, now = Date.now()) {
  if (!busLocation || !busLocation.isActive) return false;
  const ts = typeof busLocation.timestamp === 'number' ? busLocation.timestamp : 0;
  return now - ts <= STALE_THRESHOLD_MS;
}

/**
 * Compute bearing angle in degrees (0-360) from coordinate A to coordinate B.
 */
export function computeBearing(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Format milliseconds timestamp into a clean HH:MM:SS string.
 */
export function formatTimeAgo(timestamp, now = Date.now()) {
  if (!timestamp) return 'Never';
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return new Date(timestamp).toLocaleTimeString();
}
