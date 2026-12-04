export const STALE_THRESHOLD_MS = 30000;
export const ASSUMED_AVG_SPEED_KMH = 28;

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
  const R = 6371;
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

export function estimateEtaMinutes(distanceKm, speedKmh = ASSUMED_AVG_SPEED_KMH) {
  const effectiveSpeed = speedKmh && speedKmh > 5 ? speedKmh : ASSUMED_AVG_SPEED_KMH;
  return Math.max(1, Math.round((distanceKm / effectiveSpeed) * 60));
}

export function findNearestStopEta(busLocation, stops = []) {
  if (!busLocation || !Array.isArray(stops) || stops.length === 0) return null;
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

export function isBusLocationFresh(busLocation, now = Date.now()) {
  if (!busLocation || !busLocation.isActive) return false;
  const ts = typeof busLocation.timestamp === 'number' ? busLocation.timestamp : 0;
  return now - ts <= STALE_THRESHOLD_MS;
}
