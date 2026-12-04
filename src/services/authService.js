import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification,
  EmailAuthProvider,
  linkWithCredential,
  updatePassword,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
} from './firebase.js';

export const BOOTSTRAP_ADMIN_EMAIL = 'zain367ali998@gmail.com';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Prevent race conditions between onAuthStateChanged and explicit registration calls
let pendingProfileSetup = null;
const inFlightProfileRequests = new Map();

/**
 * Resolve or initialize the user's profile in users/{uid}.
 * Self-registration supports "passenger" and "driver" roles (never "admin", except verified bootstrap admin).
 */
export async function ensureUserProfile(firebaseUser, overrides = {}) {
  if (!firebaseUser) return null;

  if (inFlightProfileRequests.has(firebaseUser.uid)) {
    return inFlightProfileRequests.get(firebaseUser.uid);
  }

  const run = async () => {
    const userRef = doc(db, 'users', firebaseUser.uid);

    const activeOverrides = {
      ...(pendingProfileSetup &&
      (!pendingProfileSetup.email ||
        !firebaseUser.email ||
        pendingProfileSetup.email.toLowerCase() === firebaseUser.email.toLowerCase())
        ? pendingProfileSetup
        : {}),
      ...overrides,
    };

    const isVerifiedBootstrapAdmin =
      (firebaseUser.email_verified === true || firebaseUser.emailVerified === true) &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    let existingSnap;
    try {
      existingSnap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
    }

    if (existingSnap && existingSnap.exists()) {
      const existingData = { uid: firebaseUser.uid, ...existingSnap.data() };

      // Upgrade verified bootstrap admin if previously created before verification
      if (isVerifiedBootstrapAdmin && existingData.role !== 'admin') {
        try {
          await updateDoc(userRef, {
            role: 'admin',
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'admins', firebaseUser.uid), {
            email: existingData.email || firebaseUser.email,
            name: existingData.name || firebaseUser.displayName || 'Admin',
            createdAt: serverTimestamp(),
          });
          return { ...existingData, role: 'admin' };
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }

      // Ensure admins/{uid} exists for verified bootstrap admin
      if (isVerifiedBootstrapAdmin && existingData.role === 'admin') {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          if (!adminSnap.exists()) {
            await setDoc(doc(db, 'admins', firebaseUser.uid), {
              email: existingData.email || firebaseUser.email,
              name: existingData.name || firebaseUser.displayName || 'Admin',
              createdAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-fatal check
        }
      }

      return existingData;
    }

    const requestedRole = activeOverrides.role === 'driver' ? 'driver' : 'passenger';
    const assignedRole = isVerifiedBootstrapAdmin ? 'admin' : requestedRole;

    const profileData = {
      uid: firebaseUser.uid,
      name: (
        activeOverrides.name ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        (assignedRole === 'driver' ? 'Driver' : 'Passenger')
      ).slice(0, 120),
      email: (firebaseUser.email || '').slice(0, 254),
      role: assignedRole,
      phone: (activeOverrides.phone || '').slice(0, 40),
      createdAt: serverTimestamp(),
    };

    if (assignedRole === 'driver' && activeOverrides.assignedBusNumber) {
      profileData.assignedBusNumber = String(activeOverrides.assignedBusNumber)
        .trim()
        .slice(0, 40);
    }

    try {
      await setDoc(userRef, profileData);
      if (assignedRole === 'admin') {
        await setDoc(doc(db, 'admins', firebaseUser.uid), {
          email: profileData.email,
          name: profileData.name,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${firebaseUser.uid}`);
    }

    return profileData;
  };

  const promise = run().finally(() => {
    inFlightProfileRequests.delete(firebaseUser.uid);
  });
  inFlightProfileRequests.set(firebaseUser.uid, promise);
  return promise;
}

export async function loginWithEmail(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await ensureUserProfile(credential.user);
  return { user: credential.user, profile };
}

/**
 * Dedicated Admin Portal Email/Password Login:
 * Authenticates via Firebase Auth and verifies admin role in Firestore.
 */
export async function loginAsAdmin(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);

  // Reload to get latest emailVerified state
  await credential.user.reload();
  const currentUser = auth.currentUser || credential.user;

  if (
    currentUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
    !currentUser.emailVerified
  ) {
    try {
      await sendEmailVerification(currentUser);
    } catch {
      // Ignore rate-limit errors on resend
    }
    await signOut(auth);
    throw new Error(
      `Your email (${currentUser.email}) is not verified yet. A verification link was sent to your inbox—click it, or use "Sign in with Google" below for instant verified Admin access.`
    );
  }

  const profile = await ensureUserProfile(currentUser);
  let isAdminDoc = false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
    isAdminDoc = adminSnap.exists();
  } catch {
    isAdminDoc = false;
  }

  if (!profile || (profile.role !== 'admin' && !isAdminDoc)) {
    await signOut(auth);
    throw new Error(
      `Access denied: "${email.trim()}" has role "${profile?.role || 'passenger'}". Only Administrator accounts can sign in on the Admin Portal.`
    );
  }

  return { user: currentUser, profile };
}

/**
 * Dedicated Admin Portal Google Sign-In:
 * Authenticates with Google and verifies Admin role in Firestore.
 */
export async function loginAsAdminWithGoogle() {
  const credential = await signInWithPopup(auth, googleProvider);
  const profile = await ensureUserProfile(credential.user);

  let isAdminDoc = false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', credential.user.uid));
    isAdminDoc = adminSnap.exists();
  } catch {
    isAdminDoc = false;
  }

  if (!profile || (profile.role !== 'admin' && !isAdminDoc)) {
    await signOut(auth);
    throw new Error(
      `Access denied: "${credential.user.email}" does not have Administrator privileges.`
    );
  }

  return { user: credential.user, profile };
}

/**
 * Create a first-time email/password credential for the bootstrap admin email
 * and send a verification link so Firestore rules verify email_verified == true.
 */
export async function setupAdminEmailPassword(email, password) {
  const cleanEmail = email.trim();
  if (cleanEmail.toLowerCase() !== BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    throw new Error(
      `Self-setup on the Admin portal is restricted to the bootstrap admin email (${BOOTSTRAP_ADMIN_EMAIL}).`
    );
  }
  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  await sendEmailVerification(credential.user);
  await signOut(auth);
  return true;
}

/**
 * Send a Firebase Auth password reset email so an existing user
 * can set or reset their email/password login credential.
 */
export async function sendAdminPasswordReset(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Link or update an email/password credential on the currently signed-in Google Admin user
 * so they can sign in with Email + Password in the future while keeping emailVerified: true.
 */
export async function setPasswordForSignedInAdmin(newPassword) {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('You must be signed in first to set or update your password.');
  }
  const hasPasswordProvider = currentUser.providerData?.some(
    (p) => p.providerId === 'password'
  );
  if (hasPasswordProvider) {
    await updatePassword(currentUser, newPassword);
  } else {
    const cred = EmailAuthProvider.credential(currentUser.email, newPassword);
    await linkWithCredential(currentUser, cred);
  }
}

export const setPasswordForSignedInUser = setPasswordForSignedInAdmin;

/**
 * Update the currently signed-in user's own Firestore profile fields
 * strictly within what firestore.rules permits for passengers and drivers.
 */
export async function updateOwnProfile({ name, phone, assignedBusNumber, role }) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to update your profile.');
  }
  const cleanName = (name || '').trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Full name cannot be empty.');
  }
  const cleanPhone = (phone || '').trim().slice(0, 40);

  const payload = {
    name: cleanName,
    phone: cleanPhone,
    updatedAt: serverTimestamp(),
  };

  if (role === 'driver' && typeof assignedBusNumber === 'string') {
    payload.assignedBusNumber = assignedBusNumber.trim().slice(0, 40);
  }

  try {
    await updateDoc(doc(db, 'users', currentUser.uid), payload);
    if (currentUser.displayName !== cleanName) {
      await updateProfile(currentUser, { displayName: cleanName });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${currentUser.uid}`);
  }
}

/**
 * Dedicated Driver Login: authenticates with Firebase Auth and verifies
 * that users/{uid}.role is "driver" (or "admin" preview) in Cloud Firestore.
 */
export async function loginAsDriver(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const userRef = doc(db, 'users', credential.user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    await signOut(auth);
    handleFirestoreError(error, OperationType.GET, `users/${credential.user.uid}`);
  }

  const profile = snap && snap.exists() ? { uid: credential.user.uid, ...snap.data() } : null;
  if (!profile || (profile.role !== 'driver' && profile.role !== 'admin')) {
    await signOut(auth);
    throw new Error(
      `Access denied: account "${email.trim()}" has role "${profile?.role || 'passenger'}". Only registered Driver accounts can sign in on the Driver Login page.`
    );
  }

  return { user: credential.user, profile };
}

/**
 * Dedicated Driver Google Sign-In: verifies existing Driver (or Admin) profile in Firestore.
 */
export async function loginAsDriverWithGoogle() {
  const credential = await signInWithPopup(auth, googleProvider);
  const userRef = doc(db, 'users', credential.user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    await signOut(auth);
    handleFirestoreError(error, OperationType.GET, `users/${credential.user.uid}`);
  }

  if (!snap || !snap.exists()) {
    await signOut(auth);
    throw new Error(
      `No Driver profile found for "${credential.user.email}". Switch to the "Register as Driver" tab to create your driver account.`
    );
  }

  const profile = { uid: credential.user.uid, ...snap.data() };
  if (profile.role !== 'driver' && profile.role !== 'admin') {
    await signOut(auth);
    throw new Error(
      `Access denied: "${credential.user.email}" is registered as "${profile.role}". Use a Driver account or register with a different email.`
    );
  }

  return { user: credential.user, profile };
}

/**
 * Self-register a new Driver account via Firebase Email/Password.
 */
export async function registerDriver({ name, email, phone, assignedBusNumber, password }) {
  const cleanEmail = email.trim();
  const cleanName = name.trim();
  const cleanPhone = (phone || '').trim();
  const cleanBus = (assignedBusNumber || '').trim();

  pendingProfileSetup = {
    email: cleanEmail,
    name: cleanName,
    phone: cleanPhone,
    assignedBusNumber: cleanBus,
    role: 'driver',
  };

  try {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    if (cleanName) {
      await updateProfile(credential.user, { displayName: cleanName });
    }
    const profile = await ensureUserProfile(credential.user, {
      name: cleanName,
      phone: cleanPhone,
      assignedBusNumber: cleanBus,
      role: 'driver',
    });
    return { user: credential.user, profile };
  } finally {
    pendingProfileSetup = null;
  }
}

/**
 * Self-register a new Driver account via Google Sign-In.
 */
export async function registerDriverWithGoogle({ phone = '', assignedBusNumber = '' } = {}) {
  pendingProfileSetup = {
    phone: phone.trim(),
    assignedBusNumber: assignedBusNumber.trim(),
    role: 'driver',
  };

  try {
    const credential = await signInWithPopup(auth, googleProvider);
    const profile = await ensureUserProfile(credential.user, {
      phone: phone.trim(),
      assignedBusNumber: assignedBusNumber.trim(),
      role: 'driver',
    });

    if (profile.role !== 'driver' && profile.role !== 'admin') {
      await signOut(auth);
      throw new Error(
        `"${credential.user.email}" is already registered as a "${profile.role}". Sign in from the Passenger portal or use another Google account to register as a Driver.`
      );
    }

    return { user: credential.user, profile };
  } finally {
    pendingProfileSetup = null;
  }
}

/**
 * Self-register a new Passenger account via Firebase Email/Password.
 */
export async function registerPassenger({ name, email, phone, password }) {
  const cleanEmail = email.trim();
  const cleanName = name.trim();
  const cleanPhone = (phone || '').trim();

  pendingProfileSetup = {
    email: cleanEmail,
    name: cleanName,
    phone: cleanPhone,
    role: 'passenger',
  };

  try {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    if (cleanName) {
      await updateProfile(credential.user, { displayName: cleanName });
    }
    const profile = await ensureUserProfile(credential.user, {
      name: cleanName,
      phone: cleanPhone,
      role: 'passenger',
    });
    return { user: credential.user, profile };
  } finally {
    pendingProfileSetup = null;
  }
}

export async function loginWithGoogle() {
  const credential = await signInWithPopup(auth, googleProvider);
  const profile = await ensureUserProfile(credential.user);
  return { user: credential.user, profile };
}

export async function logoutUser() {
  await signOut(auth);
}

/**
 * Map Firebase Auth error codes to clear, actionable human messages.
 */
export function formatAuthError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password, or no password has been set for this account yet. Use "Forgot password?" or "Sign in with Google".';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or using "Forgot password?".';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in with Google before changing your password.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is currently disabled in Firebase Authentication. Enable it in Firebase Console → Authentication → Sign-in method → Email/Password, or use "Register / Sign in with Google" right below.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/network-request-failed':
      return 'Network unavailable. Please check your internet connection.';
    default:
      return error?.message || 'Authentication failed. Please try again.';
  }
}
