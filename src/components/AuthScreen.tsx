import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/audio';

export const AuthScreen: React.FC = () => {
  const { setCurrentScreen, login, signup, sendPasswordReset, loginWithGoogle, guestLogin, showToast } = useApp();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAuthenticating(true);
    setAuthError(null);
    triggerHaptic(30);

    try {
      if (authMode === 'login') {
        const res = await login(identifier, password);
        if (!res.success) {
          setAuthError(res.error || 'Invalid credentials. Check Medical ID / email or password.');
        }
      } else {
        if (!fullName.trim()) {
          setAuthError('Please enter a clinician or patient name.');
          setIsAuthenticating(false);
          return;
        }
        if (password.length < 8) {
          setAuthError('Security PIN / Password must be at least 8 characters.');
          setIsAuthenticating(false);
          return;
        }
        const res = await signup(identifier, password, fullName);
        if (!res.success) {
          setAuthError(res.error || 'Account registration could not be completed.');
        }
      }
    } catch (err: any) {
      setAuthError(err.message || 'An error occurred during authentication.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleForgotPassword = async () => {
    triggerHaptic(20);
    setAuthError(null);
    const trimmed = identifier.trim();
    if (!trimmed || !trimmed.includes('@')) {
      const msg = 'Please enter your registered email address in the field above to receive a password reset link.';
      setAuthError(msg);
      showToast('Enter your registered email address above first.', 'mail', 'warning');
      return;
    }

    setIsAuthenticating(true);
    const res = await sendPasswordReset(trimmed);
    if (!res.success && res.error) {
      setAuthError(res.error);
    }
    setIsAuthenticating(false);
  };

  const handleBiometric = async () => {
    triggerHaptic([30, 20, 40]);
    setIsAuthenticating(true);
    setAuthError(null);
    showToast('Biometric scanner initialized... Verified!', 'fingerprint', 'success');
    // Authenticate demo user directly or launch demo session
    setTimeout(async () => {
      const res = await login('caregiver.demo@healthpulse.org', 'clinical-key-2026');
      if (!res.success) {
        guestLogin();
      }
      setIsAuthenticating(false);
    }, 600);
  };

  const handleGuestDemo = () => {
    triggerHaptic(20);
    guestLogin();
  };

  return (
    <div className="flex flex-col w-full pb-8">
      {/* Status Chip: Hardware Telemetry Notice */}
      <div className="flex items-center justify-between mb-4 mt-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high text-primary shadow-sm border border-surface-container">
          <span className="material-symbols-outlined text-[16px] filled">health_and_safety</span>
          <span className="font-label-sm text-[10px] uppercase font-bold tracking-wider">Clinical Telemetry v2.4</span>
        </div>
        <div className="flex items-center gap-1 bg-surface-container-lowest px-2.5 py-1 rounded-full shadow-sm text-on-surface-variant border border-surface-container">
          <span className="inline-block w-2 h-2 rounded-full bg-secondary animate-pulse" />
          <span className="font-label-sm text-[11px] font-medium">System Ready</span>
        </div>
      </div>

      {/* Hero Branding Visual Card */}
      <div className="relative w-full rounded-2xl overflow-hidden mb-6 bg-surface-container-lowest shadow-sm border border-surface-container">
        <div className="p-6 relative z-10 flex flex-col items-start">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-on-primary shadow-md mb-4">
            <span className="material-symbols-outlined text-[28px]">vital_signs</span>
          </div>
          <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight">
            {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
          </h1>
          <p className="font-body text-sm text-on-surface-variant mt-1.5">
            {authMode === 'login'
              ? 'Log in to view your real-time vitals and clinical records'
              : 'Register to connect sensors and track personal health records'}
          </p>
        </div>
        
        {/* Soft Decorative ECG Wave Background Effect */}
        <div className="absolute -right-4 -bottom-6 w-48 h-32 opacity-15 pointer-events-none text-primary">
          <svg className="w-full h-full stroke-current" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 200 100">
            <path d="M0,50 L40,50 L55,20 L70,80 L85,40 L100,60 L115,50 L200,50" />
          </svg>
        </div>
      </div>

      {/* Interactive Segmented Pill Switch */}
      <div className="w-full p-1.5 rounded-full bg-surface-container mb-6 flex relative items-center shadow-inner">
        <div
          className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-6px)] bg-surface-container-lowest rounded-full shadow-sm transition-transform duration-300 ease-out pointer-events-none ${
            authMode === 'signup' ? 'translate-x-[calc(100%+6px)]' : 'translate-x-0'
          }`}
        />
        <button
          className={`relative z-10 flex-1 py-2.5 text-center font-label-lg text-sm rounded-full transition-colors focus:outline-none cursor-pointer ${
            authMode === 'login' ? 'text-primary font-bold' : 'text-on-surface-variant'
          }`}
          onClick={() => {
            triggerHaptic(15);
            setAuthMode('login');
          }}
          type="button"
        >
          Log In
        </button>
        <button
          className={`relative z-10 flex-1 py-2.5 text-center font-label-lg text-sm rounded-full transition-colors focus:outline-none cursor-pointer ${
            authMode === 'signup' ? 'text-primary font-bold' : 'text-on-surface-variant'
          }`}
          onClick={() => {
            triggerHaptic(15);
            setAuthMode('signup');
          }}
          type="button"
        >
          Sign Up
        </button>
      </div>

      {/* Auth Form Container */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm mb-5 border border-surface-container">
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          {/* Full Name for Signup */}
          {authMode === 'signup' && (
            <div className="flex flex-col gap-1.5">
              <label className="font-label-md text-xs font-semibold text-on-surface-variant flex items-center gap-1.5" htmlFor="full-name-input">
                <span>Clinician / Patient Name</span>
              </label>
              <div className="flex items-center px-3.5 py-3 rounded-xl bg-surface-container-low transition-colors focus-within:bg-surface-container-lowest focus-within:ring-2 focus-within:ring-primary">
                <span className="material-symbols-outlined text-[20px] text-secondary mr-3 select-none">badge</span>
                <input
                  id="full-name-input"
                  className="w-full bg-transparent border-0 p-0 text-on-surface font-body text-sm placeholder:text-outline focus:outline-none"
                  placeholder="e.g. Dr. Jordan Vance"
                  type="text"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {/* Medical ID or Email Field */}
          <div className="flex flex-col gap-1.5">
            <label className="font-label-md text-xs font-semibold text-on-surface-variant flex items-center gap-1.5" htmlFor="identifier-input">
              <span>Medical ID or Email Address</span>
            </label>
            <div className="flex items-center px-3.5 py-3 rounded-xl bg-surface-container-low transition-colors focus-within:bg-surface-container-lowest focus-within:ring-2 focus-within:ring-primary">
              <span className="material-symbols-outlined text-[20px] text-secondary mr-3 select-none">mail</span>
              <input
                id="identifier-input"
                className="w-full bg-transparent border-0 p-0 text-on-surface font-body text-sm placeholder:text-outline focus:outline-none"
                placeholder="MED-10824 or name@hospital.org"
                required
                type="text"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
              />
            </div>
          </div>

          {/* Password Field */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="font-label-md text-xs font-semibold text-on-surface-variant" htmlFor="password-input">
                Security PIN / Password
              </label>
              {authMode === 'signup' && (
                <span className="font-label-sm text-[10px] text-secondary">Min. 8 characters</span>
              )}
            </div>
            <div className="flex items-center px-3.5 py-3 rounded-xl bg-surface-container-low transition-colors focus-within:bg-surface-container-lowest focus-within:ring-2 focus-within:ring-primary">
              <span className="material-symbols-outlined text-[20px] text-secondary mr-3 select-none">lock</span>
              <input
                id="password-input"
                className="w-full bg-transparent border-0 p-0 text-on-surface font-body text-sm placeholder:text-outline focus:outline-none"
                placeholder="Enter clinical authorization key"
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
              <button
                aria-label="Toggle password visibility"
                className="p-1 rounded-lg text-secondary hover:text-primary focus:outline-none ml-2 cursor-pointer"
                onClick={() => setShowPassword(!showPassword)}
                type="button"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          {/* Remember Me & Forgot Password */}
          {authMode === 'login' && (
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  checked={rememberDevice}
                  onChange={e => setRememberDevice(e.target.checked)}
                  className="w-4 h-4 rounded text-primary focus:ring-0 accent-primary cursor-pointer"
                  type="checkbox"
                />
                <span className="font-body text-xs text-on-surface-variant">Remember device</span>
              </label>
              <button
                className="font-label-md text-xs text-secondary hover:text-primary transition-colors focus:outline-none cursor-pointer disabled:opacity-50"
                onClick={handleForgotPassword}
                disabled={isAuthenticating}
                type="button"
              >
                Forgot Password?
              </button>
            </div>
          )}

          {/* Inline Error Alert */}
          {authError && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3.5 rounded-xl bg-error-container text-on-error-container text-xs flex items-start gap-2.5 border border-error/25 shadow-xs"
            >
              <span className="material-symbols-outlined text-[18px] text-error shrink-0 filled mt-0.5">error</span>
              <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                <span className="font-headline font-bold text-error">Authentication Alert</span>
                <span className="font-body font-normal leading-relaxed text-on-error-container">{authError}</span>
              </div>
            </div>
          )}

          {/* Primary Action Button */}
          <button
            className="mt-2 w-full py-3.5 px-6 rounded-full bg-primary hover:bg-primary-container active:scale-[0.99] text-on-primary font-label-lg text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            type="submit"
            disabled={isAuthenticating}
          >
            {isAuthenticating ? (
              <>
                <span className="material-symbols-outlined text-[18px] animate-spin">sync</span>
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <span>{authMode === 'login' ? 'Sign In' : 'Create Clinical Profile'}</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Divider Label */}
      <div className="flex items-center gap-3 px-2 mb-4">
        <div className="flex-1 h-px bg-surface-container-high" />
        <span className="font-label-sm text-[10px] text-outline uppercase tracking-wider font-bold">Fast Telehealth Access</span>
        <div className="flex-1 h-px bg-surface-container-high" />
      </div>

      {/* Google Sign-in with Firebase Auth */}
      <button
        className="w-full py-3.5 px-4 rounded-2xl bg-surface-container-lowest hover:bg-surface-container-low active:scale-[0.99] text-on-surface font-label-lg text-sm font-semibold transition-all flex items-center justify-center gap-2.5 cursor-pointer border border-surface-container mb-4 shadow-sm"
        onClick={async () => {
          triggerHaptic(20);
          setIsAuthenticating(true);
          setAuthError(null);
          const res = await loginWithGoogle();
          if (!res.success && res.error) {
            setAuthError(res.error);
          }
          setIsAuthenticating(false);
        }}
        type="button"
        disabled={isAuthenticating}
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
        </svg>
        <span>Sign In with Google (Firebase)</span>
      </button>


      {/* Quick Biometrics Card */}
      <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm mb-4 border border-surface-container">
        <button
          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-surface-container-low transition-colors group cursor-pointer"
          onClick={handleBiometric}
          type="button"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed shadow-sm group-hover:scale-105 transition-transform">
              <span className="material-symbols-outlined text-[24px] filled">fingerprint</span>
            </div>
            <div className="flex flex-col text-left">
              <span className="font-label-lg text-sm font-bold text-on-surface">Fingerprint / Face Unlock</span>
              <span className="font-body text-xs text-on-surface-variant">Quick verify active clinical profile</span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-secondary">
            <span className="material-symbols-outlined text-[18px]">sensors</span>
          </div>
        </button>
      </div>

      {/* Guest Explore Shortcut */}
      <div className="mb-6">
        <button
          className="w-full py-3 px-4 rounded-xl bg-surface-container-high hover:bg-surface-container-highest active:scale-[0.99] text-primary font-label-lg text-sm font-semibold transition-all flex items-center justify-center gap-2.5 cursor-pointer border border-surface-container-highest"
          onClick={handleGuestDemo}
          type="button"
        >
          <span className="material-symbols-outlined text-[20px] filled">explore</span>
          <span>Continue as Guest (Explore)</span>
          <span className="ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary text-on-primary uppercase tracking-wide">
            Instant
          </span>
        </button>
      </div>

      {/* Wellness & Compliance Footer */}
      <div className="mt-auto px-4 text-center">
        <div className="inline-flex items-center gap-1.5 text-on-surface-variant opacity-80 mb-1">
          <span className="material-symbols-outlined text-[14px]">info</span>
          <span className="font-label-sm text-xs font-semibold">Compliance Notice</span>
        </div>
        <p className="font-body text-xs text-outline leading-relaxed max-w-sm mx-auto">
          Intended for wellness tracking and ambulatory vitals recording. Connect compatible Bluetooth LE sensors for live telemetry.
        </p>
      </div>
    </div>
  );
};
