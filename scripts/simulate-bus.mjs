/**
 * Standalone Bus Movement Simulator for Demo & Testing (Phase 6)
 * Usage: node scripts/simulate-bus.mjs <DRIVER_EMAIL> <DRIVER_PASSWORD> <ROUTE_ID>
 */
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

const firebaseConfig = JSON.parse(
  readFileSync(new URL('../firebase-applet-config.json', import.meta.url), 'utf8')
);

const [, , email, password, routeId] = process.argv;
if (!email || !password || !routeId) {
  console.error('Usage: node scripts/simulate-bus.mjs <DRIVER_EMAIL> <DRIVER_PASSWORD> <ROUTE_ID>');
  process.exit(1);
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const waypoints = [
  [37.7749, -122.4194],
  [37.7793, -122.4192],
  [37.7844, -122.4079],
  [37.7918, -122.4005],
  [37.7955, -122.3937],
];

const cred = await signInWithEmailAndPassword(auth, email, password);
const driverId = cred.user.uid;
console.log(`Signed in as driver ${driverId}. Publishing moving GPS every 4 seconds...`);

let step = 0;
const timer = setInterval(async () => {
  const seg = Math.floor(step / 4) % waypoints.length;
  const next = (seg + 1) % waypoints.length;
  const frac = (step % 4) / 4;
  const lat = waypoints[seg][0] + (waypoints[next][0] - waypoints[seg][0]) * frac;
  const lng = waypoints[seg][1] + (waypoints[next][1] - waypoints[seg][1]) * frac;

  await setDoc(
    doc(db, 'bus_locations', driverId),
    {
      driverId,
      routeId,
      latitude: lat,
      longitude: lng,
      timestamp: Date.now(),
      isActive: true,
      speedKmh: 28,
      busNumber: 'SIM-101',
      driverName: 'CLI Simulator',
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  console.log(`[${new Date().toLocaleTimeString()}] Published: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
  step += 1;
}, 4000);

process.on('SIGINT', async () => {
  clearInterval(timer);
  await setDoc(
    doc(db, 'bus_locations', driverId),
    {
      driverId,
      routeId,
      latitude: 0,
      longitude: 0,
      timestamp: Date.now(),
      isActive: false,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  console.log('Simulator stopped cleanly.');
  process.exit(0);
});
