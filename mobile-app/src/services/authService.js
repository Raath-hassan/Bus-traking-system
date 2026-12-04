import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';

export async function fetchUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return { uid, ...snap.data() };
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await fetchUserProfile(cred.user.uid);
  return { user: cred.user, profile };
}

export async function loginAsDriver(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await fetchUserProfile(cred.user.uid);
  if (!profile || profile.role !== 'driver') {
    await signOut(auth);
    throw new Error('Only registered Driver accounts can sign in on Driver Login.');
  }
  return { user: cred.user, profile };
}

/**
 * Self-register a new Passenger account via Firebase Auth + Firestore.
 */
export async function registerPassenger({ name, email, phone, password }) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = name.trim();
  await updateProfile(cred.user, { displayName: cleanName });

  const profileData = {
    uid: cred.user.uid,
    name: cleanName.slice(0, 120),
    email: email.trim().slice(0, 254),
    phone: (phone || '').trim().slice(0, 40),
    role: 'passenger',
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'users', cred.user.uid), profileData);
  return { user: cred.user, profile: profileData };
}

/**
 * Self-register a new Driver account via Firebase Auth + Firestore.
 */
export async function registerDriver({ name, email, phone, assignedBusNumber, password }) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = name.trim();
  await updateProfile(cred.user, { displayName: cleanName });

  const profileData = {
    uid: cred.user.uid,
    name: cleanName.slice(0, 120),
    email: email.trim().slice(0, 254),
    phone: (phone || '').trim().slice(0, 40),
    assignedBusNumber: (assignedBusNumber || '').trim().slice(0, 40),
    role: 'driver',
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'users', cred.user.uid), profileData);
  return { user: cred.user, profile: profileData };
}

export async function updateOwnProfile({ name, phone, assignedBusNumber, role }) {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('You must be signed in.');
  const cleanName = (name || '').trim().slice(0, 120);
  if (!cleanName) throw new Error('Full name is required.');

  const payload = {
    name: cleanName,
    phone: (phone || '').trim().slice(0, 40),
    updatedAt: serverTimestamp(),
  };
  if (role === 'driver' && typeof assignedBusNumber === 'string') {
    payload.assignedBusNumber = assignedBusNumber.trim().slice(0, 40);
  }
  await updateDoc(doc(db, 'users', currentUser.uid), payload);
  await updateProfile(currentUser, { displayName: cleanName });
}

export async function logout() {
  await signOut(auth);
}

export function formatAuthError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is disabled in Firebase Console. Enable Email/Password under Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'No internet connection. Please check your network and try again.';
    default:
      return error?.message || 'Authentication failed.';
  }
}
