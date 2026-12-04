import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Bus,
} from 'lucide-react';
import Transit3DScene from './Transit3DScene.jsx';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  loginAsAdmin,
  loginAsAdminWithGoogle,
  sendAdminPasswordReset,
  setupAdminEmailPassword,
  formatAuthError,
} from '../services/authService.js';

export default function AdminLoginPage({ onBackToMainLogin, initialNotice = '' }) {
  const [adminMode, setAdminMode] = useState('login'); // 'login' | 'setup'
  const [email, setEmail] = useState(BOOTSTRAP_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(initialNotice || '');
  const [infoMsg, setInfoMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Please enter your administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      if (adminMode === 'setup') {
        await setupAdminEmailPassword(email, password);
        setInfoMsg(
          `Password configured and verification email sent to ${email.trim()}. Verify your email (or click Sign in with Google) to enter the Admin Dashboard.`
        );
        setAdminMode('login');
      } else {
        await loginAsAdmin(email, password);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAdmin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      await loginAsAdminWithGoogle();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Enter your administrator email address first.');
      return;
    }
    setSubmitting(true);
    try {
      await sendAdminPasswordReset(email);
      setInfoMsg(
        `Password setup / reset link sent to ${email.trim()}. Check your inbox (and spam folder) to set a new password.`
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#070B14] transit-grid-bg text-slate-100 flex flex-col lg:flex-row">
      {/* Left 3D Operations Showcase Panel */}
      <div className="lg:w-7/12 relative flex flex-col justify-between p-8 lg:p-12 border-b lg:border-b-0 lg:border-r border-white/[0.08] overflow-hidden">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/25">
              <Bus className="w-5 h-5 stroke-[2.3]" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap">
              TransitPulse Admin
            </span>
          </div>

          {onBackToMainLogin && (
            <button
              type="button"
              onClick={onBackToMainLogin}
              className="px-3.5 py-2 rounded-xl bg-[#141E33] border border-white/[0.08] hover:border-amber-400/40 text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Passenger &amp; Driver Portals</span>
            </button>
          )}
        </div>

        <div className="relative z-10 my-8 lg:my-0 flex-1 flex flex-col justify-center">
          <div className="h-[280px] sm:h-[360px] lg:h-[420px] w-full rounded-2xl border border-white/[0.1] bg-[#0B1120]/70 backdrop-blur-sm overflow-hidden shadow-2xl">
            <Transit3DScene activeBusCount={3} />
          </div>

          <div className="mt-8 max-w-xl">
            <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
              Fleet Command Center for routes, stops, and drivers.
            </h1>
            <p className="mt-3 text-base text-slate-400 leading-relaxed">
              Protected by AdminRouteGuard and Firestore RBAC rules. Manage transit lines, map stop coordinates, provision drivers, and monitor active buses in real time.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span>Firestore Role Guard</span>
              <span aria-hidden="true">·</span>
              <span>Secondary Auth Driver Provisioning</span>
              <span aria-hidden="true">·</span>
              <span>OpenStreetMap Fleet View</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          Admin Portal · Authorized Fleet Administrators Only
        </div>
      </div>

      {/* Right Admin Login Card */}
      <div className="lg:w-5/12 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md card-3d rounded-2xl p-7 sm:p-8">
          <button
            type="button"
            onClick={() => {
              if (onBackToMainLogin) {
                onBackToMainLogin();
              } else if (typeof window !== 'undefined') {
                window.location.hash = '#/login';
              }
            }}
            className="mb-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Go back to previous login screen"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Admin Portal Login
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {adminMode === 'setup'
                  ? 'Set up your bootstrap Admin email & password'
                  : 'Sign in to access the Fleet Admin Dashboard'}
              </p>
            </div>
          </div>

          {/* Mode Toggle: Sign In vs First-Time Email/Password Setup */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#070B14] rounded-xl border border-white/[0.08] mb-5">
            <button
              type="button"
              onClick={() => {
                setAdminMode('login');
                setErrorMsg('');
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                adminMode === 'login'
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Admin Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminMode('setup');
                setErrorMsg('');
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                adminMode === 'setup'
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Set Admin Password
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-200 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-emerald-200 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Administrator Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={BOOTSTRAP_ADMIN_EMAIL}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  {adminMode === 'setup' ? 'Create Password (min 6 chars)' : 'Password'}
                </label>
                {adminMode === 'login' && (
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-[11px] font-medium text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>Forgot / Set Password</span>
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
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              <span>
                {submitting
                  ? 'Verifying Admin...'
                  : adminMode === 'setup'
                  ? 'Create Admin Email/Password'
                  : 'Login to Admin Dashboard'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-800" />
            <span className="text-xs text-slate-500">recommended instant access</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleAdmin}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Sign in with Google ({BOOTSTRAP_ADMIN_EMAIL})</span>
          </button>

          <p className="mt-4 text-[11px] text-slate-500 text-center leading-relaxed">
            Signing in with Google once lets you link a password inside the dashboard so both Google and Email/Password logins work anytime.
          </p>
        </div>
      </div>
    </div>
  );
}
