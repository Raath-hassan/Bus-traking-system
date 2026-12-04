import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  getDocs,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  OperationType,
  handleFirestoreError,
  createAuthUserWithoutSignOut,
} from './firebase.js';

// ---------------------------------------------------------------------------
// Subscriptions (Realtime onSnapshot)
// ---------------------------------------------------------------------------

export function subscribeRoutes(callback, onError) {
  const q = query(collection(db, 'routes'), orderBy('name', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'routes');
    }
  );
}

export function subscribeStopsForRoute(routeId, callback, onError) {
  if (!routeId) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, 'stops'),
    where('routeId', '==', routeId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'stops');
    }
  );
}

export function subscribeAllStops(callback, onError) {
  return onSnapshot(
    collection(db, 'stops'),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'stops');
    }
  );
}

export function subscribeDrivers(callback, onError) {
  const q = query(collection(db, 'users'), where('role', '==', 'driver'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

export function subscribePassengers(callback, onError) {
  const q = query(collection(db, 'users'), where('role', '==', 'passenger'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

export function subscribeAllUsers(callback, onError) {
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

export function subscribeActiveBusLocations(callback, onError) {
  const q = query(
    collection(db, 'bus_locations'),
    where('isActive', '==', true)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'bus_locations');
    }
  );
}

export function subscribeAllBusLocations(callback, onError) {
  return onSnapshot(
    collection(db, 'bus_locations'),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'bus_locations');
    }
  );
}

export function subscribeRouteBusLocation(routeId, callback, onError) {
  if (!routeId) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, 'bus_locations'),
    where('routeId', '==', routeId),
    where('isActive', '==', true)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'bus_locations');
    }
  );
}

// ---------------------------------------------------------------------------
// Admin Route CRUD
// ---------------------------------------------------------------------------

export async function createRoute({ name, busNumber, assignedDriverId = '', color = '#0EA5E9' }) {
  try {
    const ref = await addDoc(collection(db, 'routes'), {
      name: name.trim().slice(0, 120),
      busNumber: busNumber.trim().slice(0, 40),
      assignedDriverId: (assignedDriverId || '').trim().slice(0, 128),
      stopIds: [],
      color,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'routes');
  }
}

export async function updateRoute(routeId, { name, busNumber, assignedDriverId, color, stopIds }) {
  try {
    const payload = {
      name: name.trim().slice(0, 120),
      busNumber: busNumber.trim().slice(0, 40),
      assignedDriverId: (assignedDriverId || '').trim().slice(0, 128),
      stopIds: Array.isArray(stopIds) ? stopIds.slice(0, 100) : [],
      updatedAt: serverTimestamp(),
    };
    if (color) payload.color = color;
    await updateDoc(doc(db, 'routes', routeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `routes/${routeId}`);
  }
}

export async function deleteRoute(routeId) {
  try {
    const stopsSnap = await getDocs(
      query(collection(db, 'stops'), where('routeId', '==', routeId))
    );
    const batch = writeBatch(db);
    stopsSnap.forEach((s) => batch.delete(s.ref));
    batch.delete(doc(db, 'routes', routeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `routes/${routeId}`);
  }
}

// ---------------------------------------------------------------------------
// Admin Stop CRUD
// ---------------------------------------------------------------------------

export async function createStop({ name, latitude, longitude, routeId, order }) {
  try {
    const stopRef = await addDoc(collection(db, 'stops'), {
      name: name.trim().slice(0, 120),
      latitude: Number(latitude),
      longitude: Number(longitude),
      routeId,
      order: parseInt(order, 10) || 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Keep route.stopIds synchronized
    const stopsSnap = await getDocs(
      query(collection(db, 'stops'), where('routeId', '==', routeId))
    );
    const orderedIds = stopsSnap.docs
      .map((d) => ({ id: d.id, order: d.data().order ?? 0 }))
      .sort((a, b) => a.order - b.order)
      .map((s) => s.id)
      .slice(0, 100);

    await updateDoc(doc(db, 'routes', routeId), {
      stopIds: orderedIds,
      updatedAt: serverTimestamp(),
    });

    return stopRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'stops');
  }
}

export async function updateStop(stopId, { name, latitude, longitude, routeId, order }) {
  try {
    await updateDoc(doc(db, 'stops', stopId), {
      name: name.trim().slice(0, 120),
      latitude: Number(latitude),
      longitude: Number(longitude),
      routeId,
      order: parseInt(order, 10) || 1,
      updatedAt: serverTimestamp(),
    });

    const stopsSnap = await getDocs(
      query(collection(db, 'stops'), where('routeId', '==', routeId))
    );
    const orderedIds = stopsSnap.docs
      .map((d) => ({ id: d.id, order: d.data().order ?? 0 }))
      .sort((a, b) => a.order - b.order)
      .map((s) => s.id)
      .slice(0, 100);

    await updateDoc(doc(db, 'routes', routeId), {
      stopIds: orderedIds,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `stops/${stopId}`);
  }
}

export async function deleteStop(stopId, routeId) {
  try {
    await deleteDoc(doc(db, 'stops', stopId));
    if (routeId) {
      const stopsSnap = await getDocs(
        query(collection(db, 'stops'), where('routeId', '==', routeId))
      );
      const orderedIds = stopsSnap.docs
        .map((d) => ({ id: d.id, order: d.data().order ?? 0 }))
        .sort((a, b) => a.order - b.order)
        .map((s) => s.id)
        .slice(0, 100);
      await updateDoc(doc(db, 'routes', routeId), {
        stopIds: orderedIds,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stops/${stopId}`);
  }
}

// ---------------------------------------------------------------------------
// Admin Driver Creation (Non-disruptive secondary Firebase app)
// ---------------------------------------------------------------------------

export async function createDriverAccount({ name, phone, email, password, assignedBusNumber }) {
  // 1. Create Auth user via isolated secondary app instance (Admin stays logged in!)
  const driverUid = await createAuthUserWithoutSignOut(email, password);

  // 2. Write users/{driverUid} using primary Admin session
  try {
    await setDoc(doc(db, 'users', driverUid), {
      uid: driverUid,
      name: name.trim().slice(0, 120),
      email: email.trim().slice(0, 254),
      phone: (phone || '').trim().slice(0, 40),
      role: 'driver',
      assignedBusNumber: (assignedBusNumber || '').trim().slice(0, 40),
      createdAt: serverTimestamp(),
    });
    return driverUid;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${driverUid}`);
  }
}

export async function updateDriverProfile(driverUid, { name, phone, assignedBusNumber }) {
  try {
    await updateDoc(doc(db, 'users', driverUid), {
      name: name.trim().slice(0, 120),
      phone: (phone || '').trim().slice(0, 40),
      assignedBusNumber: (assignedBusNumber || '').trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${driverUid}`);
  }
}

export async function deleteDriverProfile(driverUid) {
  try {
    await deleteDoc(doc(db, 'users', driverUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${driverUid}`);
  }
}

export async function deletePassengerProfile(passengerUid) {
  try {
    await deleteDoc(doc(db, 'users', passengerUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${passengerUid}`);
  }
}

// ---------------------------------------------------------------------------
// Driver / Simulator Live GPS Telemetry Writes
// ---------------------------------------------------------------------------

export async function publishBusLocation({
  driverId,
  routeId,
  latitude,
  longitude,
  isActive,
  speedKmh = 0,
  heading = 0,
  busNumber = '',
  driverName = '',
}) {
  try {
    await setDoc(
      doc(db, 'bus_locations', driverId),
      {
        driverId,
        routeId,
        latitude: Number(latitude),
        longitude: Number(longitude),
        timestamp: Date.now(),
        isActive: Boolean(isActive),
        speedKmh: Number(speedKmh) || 0,
        heading: Number(heading) || 0,
        busNumber: (busNumber || '').slice(0, 40),
        driverName: (driverName || '').slice(0, 120),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bus_locations/${driverId}`);
  }
}

export async function stopBusTrip(driverId, routeId = '') {
  try {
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
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bus_locations/${driverId}`);
  }
}

// ---------------------------------------------------------------------------
// Demo Route Seeder (Helps Admin immediately populate sample transit data)
// ---------------------------------------------------------------------------

export async function seedSampleTransitRoute(adminUid) {
  const routeId = await createRoute({
    name: 'Metro Express Line 1 — Downtown Loop',
    busNumber: 'BUS-104',
    assignedDriverId: adminUid || '',
    color: '#0EA5E9',
  });

  const sampleStops = [
    { name: 'Central Transit Terminal', latitude: 37.7749, longitude: -122.4194, order: 1 },
    { name: 'Civic Plaza Station', latitude: 37.7793, longitude: -122.4192, order: 2 },
    { name: 'Market & Powell Hub', latitude: 37.7844, longitude: -122.4079, order: 3 },
    { name: 'Financial District North', latitude: 37.7918, longitude: -122.4005, order: 4 },
    { name: 'Embarcadero Ferry Gate', latitude: 37.7955, longitude: -122.3937, order: 5 },
  ];

  for (const s of sampleStops) {
    await createStop({ ...s, routeId });
  }

  return routeId;
}

// ---------------------------------------------------------------------------
// Passenger Bus Registration & Driver Boarding Queue (bus_bookings)
// ---------------------------------------------------------------------------

export function subscribePassengerBookings(passengerId, callback, onError) {
  if (!passengerId) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, 'bus_bookings'),
    where('passengerId', '==', passengerId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'bus_bookings');
    }
  );
}

export function subscribeRouteBookings(routeId, callback, onError) {
  if (!routeId) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, 'bus_bookings'),
    where('routeId', '==', routeId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return ta - tb;
        });
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'bus_bookings');
    }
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
  try {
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
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'bus_bookings');
  }
}

export async function cancelBusBooking(bookingId) {
  try {
    await updateDoc(doc(db, 'bus_bookings', bookingId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bus_bookings/${bookingId}`);
  }
}

export async function updateBookingStatus(bookingId, status, driverId = '') {
  try {
    const payload = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (driverId) {
      payload.driverId = driverId.trim().slice(0, 128);
    }
    await updateDoc(doc(db, 'bus_bookings', bookingId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bus_bookings/${bookingId}`);
  }
}

