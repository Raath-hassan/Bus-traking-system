import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  orderBy,
} from 'firebase/firestore';
import { db } from './firebase';

export function subscribeRoutes(onData, onError) {
  const q = query(collection(db, 'routes'), orderBy('name', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    onError
  );
}

export function subscribeStopsForRoute(routeId, onData, onError) {
  if (!routeId) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'stops'), where('routeId', '==', routeId));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      onData(items);
    },
    onError
  );
}

export function subscribeRouteBusLocation(routeId, onData, onError) {
  if (!routeId) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'bus_locations'),
    where('routeId', '==', routeId),
    where('isActive', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    onError
  );
}

export function subscribeAllStops(onData, onError) {
  return onSnapshot(
    collection(db, 'stops'),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      onData(items);
    },
    onError
  );
}

export function subscribeActiveBusLocations(onData, onError) {
  const q = query(
    collection(db, 'bus_locations'),
    where('isActive', '==', true)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    onError
  );
}

export function subscribePassengerBookings(passengerId, onData, onError) {
  if (!passengerId) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'bus_bookings'),
    where('passengerId', '==', passengerId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
      onData(items);
    },
    onError
  );
}

export function subscribeRouteBookings(routeId, onData, onError) {
  if (!routeId) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'bus_bookings'),
    where('routeId', '==', routeId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return ta - tb;
        });
      onData(items);
    },
    onError
  );
}

export async function createBusBooking({
  passengerId,
  passengerName,
  passengerPhone = '',
  routeId,
  routeName = '',
  busNumber,
  driverId = '',
  stopId,
  stopName,
  seats = 1,
}) {
  const cleanSeats = Math.min(10, Math.max(1, parseInt(seats, 10) || 1));
  const ref = await addDoc(collection(db, 'bus_bookings'), {
    passengerId: (passengerId || '').trim().slice(0, 128),
    passengerName: (passengerName || 'Passenger').trim().slice(0, 120),
    passengerPhone: (passengerPhone || '').trim().slice(0, 40),
    routeId: (routeId || '').trim().slice(0, 128),
    routeName: (routeName || '').trim().slice(0, 120),
    busNumber: (busNumber || 'BUS').trim().slice(0, 40),
    driverId: (driverId || '').trim().slice(0, 128),
    stopId: (stopId || '').trim().slice(0, 128),
    stopName: (stopName || 'Bus Stop').trim().slice(0, 120),
    seats: cleanSeats,
    status: 'waiting',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function cancelBusBooking(bookingId) {
  await updateDoc(doc(db, 'bus_bookings', bookingId), {
    status: 'cancelled',
    updatedAt: serverTimestamp(),
  });
}

export async function updateBookingStatus(bookingId, status, driverId = '') {
  const payload = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (driverId) {
    payload.driverId = driverId.trim().slice(0, 128);
  }
  await updateDoc(doc(db, 'bus_bookings', bookingId), payload);
}

