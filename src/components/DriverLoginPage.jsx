import React, { useState } from 'react';
import {
  Bus,
  Lock,
  Mail,
  User,
  Phone,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import Transit3DScene from './Transit3DScene.jsx';
import {
  loginAsDriver,
  loginAsDriverWithGoogle,
  registerDriver,
  registerDriverWithGoogle,
  sendAdminPasswordReset,
  formatAuthError,
} from '../services/authService.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function DriverLoginPage({ onBackToMainLogin }) {
  const { refreshProfile } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [assignedBusNumber, setAssignedBusNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Please enter your driver email and password.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (!assignedBusNumber.trim()) {
        setErrorMsg('Please enter your bus number (e.g. BUS-104).');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginAsDriver(email, password);
      } else {
        await registerDriver({
          name,
          email,
          phone,
          assignedBusNumber,
          password,
        });
      }
      await refreshProfile();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleDriverAuth = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await registerDriverWithGoogle({
          phone,
          assignedBusNumber,
        });
      } else {
        await loginAsDriverWithGoogle();
      }
      await refreshProfile();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Enter your driver email address first to receive a password reset link.');
      return;
    }
    setSubmitting(true);
    try {
      await sendAdminPasswordReset(email);
      setInfoMsg(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#070B14] transit-grid-bg text-slate-100 flex flex-col lg:flex-row">
      {/* Left 3D Spatial Driver Dispatch Panel */}
      <div className="lg:w-7/12 relative flex flex-col justify-between p-8 lg:p-12 border-b lg:border-b-0 lg:border-r border-white/[0.08] overflow-hidden">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/25">
              <Bus className="w-5 h-5 stroke-[2.3]" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap">
              TransitPulse Driver
            </span>
          </div>

          {onBackToMainLogin && (
            <button
              type="button"
              onClick={onBackToMainLogin}
              className="px-3.5 py-2 rounded-xl bg-[#141E33] border border-white/[0.08] hover:border-emerald-400/40 text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Passenger &amp; Admin Login</span>
            </button>
          )}
        </div>

        <div className="relative z-10 my-8 lg:my-0 flex-1 flex flex-col justify-center">
          <div className="h-[280px] sm:h-[360px] lg:h-[420px] w-full rounded-2xl border border-white/[0.1] bg-[#0B1120]/70 backdrop-blur-sm overflow-hidden shadow-2xl">
            <Transit3DScene activeBusCount={1} />
          </div>

          <div className="mt-8 max-w-xl">
            <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
              One-tap trip telemetry for active bus drivers.
            </h1>
            <p className="mt-3 text-base text-slate-400 leading-relaxed">
              Sign in or register your Driver profile with Firebase to stream live GPS coordinates to passengers and fleet dispatchers in real time.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span>Firebase Driver Registration</span>
              <span aria-hidden="true">·</span>
              <span>Real-time Firestore Sync</span>
              <span aria-hidden="true">·</span>
              <span>Foreground GPS Sharing</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          Driver Portal · Register or sign in with Firebase Auth &amp; Firestore
        </div>
      </div>

      {/* Right Driver Auth Card */}
      <div className="lg:w-5/12 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md card-3d rounded-2xl p-7 sm:p-8">
          <button
            type="button"
            onClick={() => {
              if (mode === 'register') {
                setMode('login');
                setErrorMsg('');
                setInfoMsg('');
              } else if (onBackToMainLogin) {
                onBackToMainLogin();
              } else if (typeof window !== 'undefined') {
                window.location.hash = '#/login';
              }
            }}
            className="mb-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#070B14] border border-white/[0.1] hover:border-emerald-400/40 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Go back to previous login screen"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{mode === 'register' ? 'Back to Driver Sign In' : 'Back'}</span>
          </button>

          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Navigation className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                {mode === 'login' ? 'Driver Login' : 'Register as Driver'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {mode === 'login'
                  ? 'Sign in to start broadcasting live bus GPS'
                  : 'Create your Driver profile in Firebase'}
              </p>
            </div>
          </div>

          {/* Segmented Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#070B14] rounded-xl border border-white/[0.08] mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Driver Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Register as Driver
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-200 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-emerald-200 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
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
                      placeholder="Jordan Patel"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                        placeholder="+1 555 019 4200"
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Bus Number
                    </label>
                    <div className="relative">
                      <Bus className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={assignedBusNumber}
                        onChange={(e) => setAssignedBusNumber(e.target.value)}
                        placeholder="BUS-104"
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                        required
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Driver Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="driver@transit.org"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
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
                    className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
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
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070B14] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer"
            >
              <span>
                {submitting
                  ? mode === 'login'
                    ? 'Verifying Driver...'
                    : 'Creating Driver Account...'
                  : mode === 'login'
                  ? 'Login as Driver'
                  : 'Create Driver Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="flex-1 h-px bg-white/[0.08]" />
            <span className="text-xs text-slate-500">or continue with</span>
            <div className="flex-1 h-px bg-white/[0.08]" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleDriverAuth}
            className="w-full py-2.5 px-4 rounded-xl bg-[#070B14] hover:bg-[#141E33] border border-white/[0.12] text-slate-100 text-sm font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>
              {mode === 'register'
                ? 'Register as Driver with Google'
                : 'Sign in as Driver with Google'}
            </span>
          </button>

          {onBackToMainLogin && (
            <div className="mt-5 pt-4 border-t border-white/[0.08] text-center">
              <button
                type="button"
                onClick={onBackToMainLogin}
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                Looking for Passenger or Admin login? Switch portal
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
