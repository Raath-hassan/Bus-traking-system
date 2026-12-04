import React, { useEffect, useState } from 'react';
import { Bus, Lock, Mail, User, Phone, ArrowRight, ArrowLeft, AlertCircle, ShieldCheck, Navigation, CheckCircle2 } from 'lucide-react';
import Transit3DScene from './Transit3DScene.jsx';
import DriverLoginPage from './DriverLoginPage.jsx';
import AdminLoginPage from './AdminLoginPage.jsx';
import {
  loginWithEmail,
  registerPassenger,
  loginWithGoogle,
  sendAdminPasswordReset,
  formatAuthError,
} from '../services/authService.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthScreen({ redirectNotice = '', initialPortal = 'main' }) {
  const { refreshProfile } = useAuth();
  const [portal, setPortal] = useState(initialPortal); // 'main' | 'driver' | 'admin'
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [infoMsg, setInfoMsg] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(() => {
    if (redirectNotice) return redirectNotice;
    if (typeof window !== 'undefined') {
      const stored = window.sessionStorage.getItem('transitpulse_redirect_notice');
      if (stored) {
        window.sessionStorage.removeItem('transitpulse_redirect_notice');
        return stored;
      }
    }
    return '';
  });

  useEffect(() => {
    setPortal(initialPortal);
  }, [initialPortal]);

  useEffect(() => {
    if (redirectNotice) {
      setErrorMsg(redirectNotice);
    }
  }, [redirectNotice]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email and password.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setErrorMsg('Please enter your full name to register.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerPassenger({ name, email, phone, password });
      }
      await refreshProfile();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
      await refreshProfile();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (portal === 'driver') {
    return (
      <DriverLoginPage
        onBackToMainLogin={() => {
          setPortal('main');
          if (typeof window !== 'undefined' && window.location.hash === '#/driver-login') {
            window.history.replaceState(null, '', '#/login');
          }
        }}
      />
    );
  }

  if (portal === 'admin') {
    return (
      <AdminLoginPage
        initialNotice={redirectNotice}
        onBackToMainLogin={() => {
          setPortal('main');
          if (typeof window !== 'undefined' && window.location.hash === '#/admin-login') {
            window.history.replaceState(null, '', '#/login');
          }
        }}
      />
    );
  }

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Enter your email address first to receive a password reset link.');
      return;
    }
    setSubmitting(true);
    try {
      await sendAdminPasswordReset(email);
      setInfoMsg(`Password reset email sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#070B14] transit-grid-bg text-slate-100 flex flex-col lg:flex-row">
      {/* Left 3D Spatial Showcase */}
      <div className="lg:w-7/12 relative flex flex-col justify-between p-8 lg:p-12 border-b lg:border-b-0 lg:border-r border-white/[0.08] overflow-hidden">
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-slate-950 shadow-lg shadow-cyan-500/25">
            <Bus className="w-5 h-5 stroke-[2.3]" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap">
            TransitPulse
          </span>
        </div>

        <div className="relative z-10 my-8 flex-1 flex flex-col justify-center space-y-6">
          <div className="h-[280px] sm:h-[340px] lg:h-[390px] w-full rounded-2xl border border-white/[0.1] bg-[#0B1120]/70 backdrop-blur-sm overflow-hidden shadow-2xl">
            <Transit3DScene activeBusCount={2} />
          </div>

          <div>
            <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
              Real-time fleet telemetry and OpenStreetMap transit tracking.
            </h1>
            <p className="mt-3 text-sm lg:text-base text-slate-400 leading-relaxed max-w-xl">
              Stream live driver GPS coordinates, manage stops visually on interactive maps,
              and track ETA countdowns across web and mobile.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl tp-panel">
              <p className="text-xs font-medium text-cyan-400">Firebase Auth &amp; Firestore</p>
              <p className="mt-1 text-sm font-semibold text-white">Role-based access</p>
            </div>
            <div className="p-4 rounded-xl tp-panel">
              <p className="text-xs font-medium text-emerald-400">Leaflet OpenStreetMap</p>
              <p className="mt-1 text-sm font-semibold text-white">Zero-billing live map</p>
            </div>
            <div className="p-4 rounded-xl tp-panel">
              <p className="text-xs font-medium text-blue-400">Expo Android + Web</p>
              <p className="mt-1 text-sm font-semibold text-white">Real-time sync</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          Smart Bus Tracking System · Role-based access for Admins, Drivers, and Passengers
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="lg:w-5/12 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md card-3d rounded-2xl p-7 sm:p-8">
          {mode === 'register' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className="mb-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
              aria-label="Go back to Sign In"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          )}
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-white">
              {mode === 'login' ? 'Sign in to TransitPulse' : 'Register as Passenger'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              {mode === 'login'
                ? 'Access your Admin Dashboard, Driver Console, or Passenger Live Map.'
                : 'New self-registered accounts are created with the Passenger role.'}
            </p>
          </div>

          {/* Segmented Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#070B14] rounded-xl border border-white/[0.08] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Register as Passenger
            </button>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-200 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-emerald-200 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 555 014 8820"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@transit.org"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-[11px] font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-cyan-500/20 cursor-pointer"
            >
              <span>
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Login'
                  : 'Create Passenger Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="flex-1 h-px bg-white/[0.08]" />
            <span className="text-xs text-slate-500">or continue with</span>
            <div className="flex-1 h-px bg-white/[0.08]" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 rounded-xl bg-[#070B14] hover:bg-[#141E33] border border-white/[0.12] text-slate-100 text-sm font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>
              {mode === 'register'
                ? 'Register with Google (Passenger)'
                : 'Sign in with Google'}
            </span>
          </button>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPortal('driver');
                if (typeof window !== 'undefined') {
                  window.history.replaceState(null, '', '#/driver-login');
                }
              }}
              className="py-2.5 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/18 border border-emerald-400/25 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Driver Portal</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPortal('admin');
                if (typeof window !== 'undefined') {
                  window.history.replaceState(null, '', '#/admin-login');
                }
              }}
              className="py-2.5 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/18 border border-amber-400/25 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Portal</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
