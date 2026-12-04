import { initializeApp, getApps } from 'firebase/app';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import firebaseConfig from '../../../firebase-applet-config.json';

// Initialize Firebase App once (shared with web admin dashboard)
const app =
  getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  auth = getAuth(app);
}

const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export { app, auth, db };
