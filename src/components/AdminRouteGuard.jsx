import React, { useEffect, useState } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { db, OperationType, handleFirestoreError } from '../services/firebase.js';
import AuthScreen from './AuthScreen.jsx';

/**
 * High-order guard component that verifies the authenticated user's role
 * directly against Cloud Firestore (`users/{uid}` and `admins/{uid}`)
 * before rendering any Admin Dashboard page.
 *
 * Non-admin or unauthenticated users are redirected to the Login screen.
 */
export function AdminRouteGuard({ children, onUnauthorizedRedirect }) {
  const { user, loading: authLoading, logout } = useAuth();
  const [status, setStatus] = useState('verifying'); // 'verifying' | 'authorized' | 'unauthorized'
  const [denyReason, setDenyReason] = useState('');

  useEffect(() => {
    if (authLoading) {
      setStatus('verifying');
      return () => {};
    }

    if (!user) {
      setStatus('unauthorized');
      setDenyReason('');
      return () => {};
    }

    let cancelled = false;
    setStatus('verifying');

    async function verifyAdminInFirestore() {
      try {
        // Check both users/{uid}.role === 'admin' and authoritative admins/{uid}
        const userRef = doc(db, 'users', user.uid);
        const adminRef = doc(db, 'admins', user.uid);

        const [userSnap, adminSnap] = await Promise.all([
          getDoc(userRef).catch((err) => {
            handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
            return null;
          }),
          getDoc(adminRef).catch(() => null),
        ]);

        if (cancelled) return;

        const userRole = userSnap && userSnap.exists() ? userSnap.data()?.role : null;
        const isAdminDoc = Boolean(adminSnap && adminSnap.exists());

        if (userRole === 'admin' || isAdminDoc) {
          setStatus('authorized');
          setDenyReason('');
        } else {
          const reason = `Access denied: your account (${user.email || user.uid}) has role "${userRole || 'none'}" and does not have Admin privileges.`;
          setDenyReason(reason);
          setStatus('unauthorized');
          if (typeof window !== 'undefined') {
            window.sessionStorage.setItem('transitpulse_redirect_notice', reason);
          }
          if (onUnauthorizedRedirect) {
            onUnauthorizedRedirect();
          } else {
            await logout();
          }
        }
      } catch (err) {
        if (cancelled) return;
        const reason =
          err instanceof Error
            ? `Unable to verify administrator role: ${err.message}`
            : 'Unable to verify administrator role in Firestore.';
        setDenyReason(reason);
        setStatus('unauthorized');
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem('transitpulse_redirect_notice', reason);
        }
        if (onUnauthorizedRedirect) {
          onUnauthorizedRedirect();
        } else {
          await logout();
        }
      }
    }

    verifyAdminInFirestore();

    // Real-time listener to revoke admin access immediately if role changes in Firestore
    const unsubscribeUser = onSnapshot(
      doc(db, 'users', user.uid),
      async (snap) => {
        if (cancelled) return;
        if (snap.exists() && snap.data()?.role !== 'admin') {
          setDenyReason('Administrator privileges were revoked in Firestore. Please sign in with an admin account.');
          setStatus('unauthorized');
          if (onUnauthorizedRedirect) {
            onUnauthorizedRedirect();
          } else {
            await logout();
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      }
    );

    return () => {
      cancelled = true;
      unsubscribeUser();
    };
  }, [user, authLoading, logout, onUnauthorizedRedirect]);

  if (authLoading || status === 'verifying') {
    return (
      <div className="min-h-[calc(100vh-64px)] bg-[#070B14] transit-grid-bg flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center mb-4">
          <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <span>Verifying Admin Role in Firestore...</span>
        </div>
        <p className="text-xs text-slate-400 mt-1.5">
          Checking users/{user?.uid || 'session'} and admins registry
        </p>
      </div>
    );
  }

  if (status !== 'authorized') {
    // Redirect non-admin or signed-out users directly to the dedicated Admin Login portal
    if (typeof window !== 'undefined' && window.location.hash !== '#/admin-login') {
      window.history.replaceState(null, '', '#/admin-login');
    }
    return <AuthScreen initialPortal="admin" redirectNotice={denyReason} />;
  }

  return <>{children}</>;
}

/**
 * Higher-Order Component (HOC) factory wrapping any Admin Dashboard page component
 * with Firestore-verified AdminRouteGuard protection.
 */
export function withAdminRouteGuard(WrappedComponent) {
  function GuardedAdminComponent(props) {
    return (
      <AdminRouteGuard>
        <WrappedComponent {...props} />
      </AdminRouteGuard>
    );
  }
  GuardedAdminComponent.displayName = `withAdminRouteGuard(${
    WrappedComponent.displayName || WrappedComponent.name || 'AdminPage'
  })`;
  return GuardedAdminComponent;
}

export default AdminRouteGuard;
