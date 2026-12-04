import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bus, LogOut, ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';
import { AdminRouteGuard } from './components/AdminRouteGuard.jsx';
import PassengerView from './components/PassengerView.jsx';
import DriverView from './components/DriverView.jsx';

function AppShell() {
  const { user, profile, role, loading, authError, logout } = useAuth();
  const [adminPreviewMode, setAdminPreviewMode] = useState('admin'); // 'admin' | 'passenger' | 'driver'
  const [viewHistory, setViewHistory] = useState([]);

  const switchAdminView = (nextView) => {
    if (nextView !== adminPreviewMode) {
      setViewHistory((prev) => [...prev, adminPreviewMode]);
      setAdminPreviewMode(nextView);
    }
  };

  const goBackAdminView = () => {
    if (viewHistory.length > 0) {
      const prevView = viewHistory[viewHistory.length - 1];
      setViewHistory((prev) => prev.slice(0, -1));
      setAdminPreviewMode(prevView);
    } else if (adminPreviewMode !== 'admin') {
      setAdminPreviewMode('admin');
    }
  };
  const [requestedAdminRoute, setRequestedAdminRoute] = useState(() =>
    typeof window !== 'undefined' &&
    (window.location.hash === '#/admin' || window.location.pathname === '/admin')
  );

  const [requestedDriverLogin, setRequestedDriverLogin] = useState(() =>
    typeof window !== 'undefined' &&
    (window.location.hash === '#/driver-login' || window.location.pathname === '/driver-login')
  );

  const [requestedAdminLogin, setRequestedAdminLogin] = useState(() =>
    typeof window !== 'undefined' &&
    (window.location.hash === '#/admin-login' || window.location.pathname === '/admin-login')
  );

  useEffect(() => {
    const onHashChange = () => {
      setRequestedAdminRoute(
        window.location.hash === '#/admin' || window.location.pathname === '/admin'
      );
      setRequestedDriverLogin(
        window.location.hash === '#/driver-login' || window.location.pathname === '/driver-login'
      );
      setRequestedAdminLogin(
        window.location.hash === '#/admin-login' || window.location.pathname === '/admin-login'
      );
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-200 gap-3">
        <div className="w-11 h-11 rounded-2xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center">
          <Bus className="w-5 h-5 text-sky-400 animate-pulse" />
        </div>
        <p className="text-sm text-slate-400">Connecting to TransitPulse Firebase...</p>
      </div>
    );
  }

  if (!user) {
    const initialPortal = requestedAdminLogin
      ? 'admin'
      : requestedDriverLogin
      ? 'driver'
      : 'main';
    return <AuthScreen initialPortal={initialPortal} />;
  }

  // If a non-admin explicitly navigates to #/admin or /admin, AdminRouteGuard verifies
  // Firestore role and redirects them to the login screen.
  if (requestedAdminRoute && role !== 'admin') {
    return (
      <AdminRouteGuard>
        <AdminDashboard />
      </AdminRouteGuard>
    );
  }

  // Determine which view to show based on role
  const effectiveView =
    role === 'admin'
      ? adminPreviewMode
      : role === 'driver'
      ? 'driver'
      : 'passenger';

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      {/* Clean 3-zone Top Navigation Bar */}
      <header className="h-16 px-4 sm:px-6 border-b border-white/[0.08] bg-[#0B1120]/90 backdrop-blur-xl flex items-center justify-between gap-8 shrink-0 sticky top-0 z-30">
        {/* Zone 1: Brand (+ Back Arrow when navigating between Admin views) */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          {role === 'admin' && (viewHistory.length > 0 || adminPreviewMode !== 'admin') && (
            <button
              type="button"
              onClick={goBackAdminView}
              className="p-2 rounded-lg bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.08] text-slate-200 hover:text-white transition-colors cursor-pointer"
              aria-label="Go back to previous screen"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-slate-950 shadow-md shadow-cyan-500/20">
            <Bus className="w-4 h-4 stroke-[2.4]" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            TransitPulse
          </span>
        </div>

        {/* Zone 2: Navigation / Role Workspace Switcher (Admins only) */}
        <nav className="flex items-center gap-6 overflow-x-auto">
          {role === 'admin' ? (
            <>
              <button
                type="button"
                onClick={() => switchAdminView('admin')}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  adminPreviewMode === 'admin'
                    ? 'text-cyan-300 border-cyan-400'
                    : 'text-slate-400 border-transparent hover:text-white'
                }`}
              >
                Admin Dashboard
              </button>
              <button
                type="button"
                onClick={() => switchAdminView('passenger')}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  adminPreviewMode === 'passenger'
                    ? 'text-cyan-300 border-cyan-400'
                    : 'text-slate-400 border-transparent hover:text-white'
                }`}
              >
                Passenger Map
              </button>
              <button
                type="button"
                onClick={() => switchAdminView('driver')}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  adminPreviewMode === 'driver'
                    ? 'text-cyan-300 border-cyan-400'
                    : 'text-slate-400 border-transparent hover:text-white'
                }`}
              >
                Driver Console
              </button>
            </>
          ) : (
            <span className="text-sm font-medium text-slate-300 whitespace-nowrap shrink-0">
              {role === 'driver' ? 'Driver Console' : 'Passenger Live Map'}
            </span>
          )}
        </nav>

        {/* Zone 3: User Identity & Logout */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap">
            {profile?.name || user.email} · <span className="capitalize text-slate-200 font-medium">{role || 'passenger'}</span>
          </span>
          <button
            type="button"
            onClick={logout}
            className="px-3.5 py-2 rounded-xl bg-[#141E33] hover:bg-[#1B2844] border border-white/[0.08] text-xs font-semibold text-slate-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-cyan-400" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {authError && (
        <div className="m-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2 text-xs text-rose-200">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{authError}</span>
        </div>
      )}

      {effectiveView === 'admin' && <AdminDashboard />}
      {effectiveView === 'passenger' && <PassengerView />}
      {effectiveView === 'driver' && <DriverView />}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
