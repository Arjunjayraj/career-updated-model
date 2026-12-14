import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Mail,
  Mic,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { FEATURE_IMAGES, FeatureVisual } from './FeatureVisual';

const CAPABILITIES = [
  {
    icon: FileText,
    title: 'ATS Resume Auditing & Tailoring',
    detail: 'Parse PDF and DOCX resumes for keyword coverage, bullet rewrites, and print-ready exports.',
    iconBg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300',
    image: FEATURE_IMAGES.resume,
    imageAlt: 'Resume Studio workspace preview',
    fallbackGradient: 'bg-gradient-to-br from-teal-600 to-emerald-600',
  },
  {
    icon: Mic,
    title: 'Calibrated Mock Interviews',
    detail: 'Run timed technical and behavioral rounds with instant rubric scoring and model answers.',
    iconBg: 'bg-orange-100 text-orange-700 dark:bg-orange-950/80 dark:text-orange-300',
    image: FEATURE_IMAGES.interview,
    imageAlt: 'Mock Interview studio preview',
    fallbackGradient: 'bg-gradient-to-br from-orange-500 to-rose-600',
  },
  {
    icon: Compass,
    title: 'Role & Compensation Intelligence',
    detail: 'Inspect progression ladders, adjacent role pivots, and required skill depth for any title.',
    iconBg: 'bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300',
    image: FEATURE_IMAGES.career,
    imageAlt: 'Career Explorer trajectory preview',
    fallbackGradient: 'bg-gradient-to-br from-sky-500 to-cyan-600',
  },
  {
    icon: BarChart3,
    title: 'Skill Benchmarks & Roadmaps',
    detail: 'Track weekly deliverables and measure skill gaps against role benchmarks.',
    iconBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
    image: FEATURE_IMAGES.analytics,
    imageAlt: 'Skill Analytics radar and bar chart preview',
    fallbackGradient: 'bg-gradient-to-br from-emerald-600 to-teal-600',
  },
];

type AuthMode = 'signin' | 'signup' | 'reset';

function mapAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : 'Unable to complete authentication.';
  if (msg.includes('popup-closed-by-user')) {
    return 'Sign-in popup was closed before completing authentication.';
  }
  if (msg.includes('cancelled-popup-request')) {
    return 'A sign-in popup is already open. Finish or close it and try again.';
  }
  if (msg.includes('popup-blocked')) {
    return 'Your browser blocked the sign-in popup. Allow popups for this site and retry.';
  }
  if (msg.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Authentication. Add it in Firebase Console → Authentication → Settings → Authorized domains, or sign in with Email & Password.`;
  }
  if (msg.includes('auth/account-exists-with-different-credential')) {
    return 'An account already exists with this email using a different sign-in method. Try signing in with your original method.';
  }
  if (msg.includes('auth/network-request-failed')) {
    return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
  }
  if (msg.includes('auth/invalid-api-key')) {
    return 'Firebase API key is invalid. Verify VITE_FIREBASE_API_KEY in your environment variables (no extra quotes) and redeploy.';
  }
  if (msg.includes('auth/user-disabled')) {
    return 'This account has been disabled. Contact support or use another account.';
  }
  if (
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'Incorrect email or password. Please verify your credentials and try again.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Please choose a password that is at least 6 characters long.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). Enable it there or use Continue with Google.';
  }
  return msg;
}

export function LoginPage() {
  const {
    authUser,
    emailVerified,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshEmailVerification,
    signOut,
    theme,
    toggleTheme,
  } = useWorkspace();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const needsVerification = Boolean(authUser && !emailVerified);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await sendPasswordReset(cleanEmail);
        setNotice(`Password reset link sent to ${cleanEmail}. Check your inbox.`);
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(cleanEmail, password);
      } else {
        await signUpWithEmail(fullName.trim(), cleanEmail, password);
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const verified = await refreshEmailVerification();
      if (!verified) {
        setNotice('Email is not verified yet. Open the verification link in your inbox and try again.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await resendVerificationEmail();
      setNotice(`Verification link sent to ${authUser?.email || 'your email'}.`);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOutClick = async () => {
    setError(null);
    setNotice(null);
    await signOut();
  };

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="h-16 px-6 lg:px-12 border-b border-teal-100/90 dark:border-slate-800/90 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight bg-gradient-to-r from-teal-600 via-emerald-600 to-sky-600 dark:from-teal-400 dark:via-emerald-400 dark:to-sky-400 bg-clip-text text-transparent whitespace-nowrap shrink-0">
          CareerPilot
        </span>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="px-3.5 py-2 rounded-lg border border-teal-200/80 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-300" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-teal-600" />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </header>

      {/* Main Split Grid */}
      <main className="flex-1 flex items-center justify-center px-6 py-10 lg:px-12">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Narrative Column */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                Career Intelligence Workspace · Private Cloud Profiles
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.15] text-balance">
                Build your next career move with{' '}
                <span className="bg-gradient-to-r from-teal-600 via-emerald-600 to-sky-600 dark:from-teal-400 dark:via-emerald-400 dark:to-sky-400 bg-clip-text text-transparent">
                  clarity and precision
                </span>
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Sign in with email and password or Google to save your editable candidate profile, sync your learning roadmap, and unify resume diagnostics with interview preparation.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-teal-100 dark:border-slate-800">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="bg-white/85 dark:bg-slate-900/85 border border-teal-100/90 dark:border-slate-800 rounded-xl overflow-hidden"
                  >
                    <FeatureVisual
                      src={cap.image}
                      alt={cap.imageAlt}
                      fallbackGradient={cap.fallbackGradient}
                      fallbackIcon={Icon}
                      className="w-full aspect-[16/10] border-b border-teal-100/60 dark:border-slate-800"
                    />
                    <div className="p-3.5 space-y-1.5">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <span
                          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${cap.iconBg}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="truncate">{cap.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {cap.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-5">
            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-teal-100 dark:border-slate-800 rounded-2xl p-7 sm:p-8 space-y-5 shadow-xl shadow-teal-950/5 dark:shadow-black/30">
              {needsVerification ? (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-900 flex items-center justify-center text-teal-700 dark:text-teal-300">
                      <Mail className="w-5 h-5" />
                    </div>
                    <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                      Verify your email
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Confirm the verification link sent to{' '}
                      <span className="font-medium text-slate-900 dark:text-white">
                        {authUser?.email}
                      </span>{' '}
                      to unlock your private cloud profile. Check spam or resend below if needed.
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  {notice && (
                    <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{notice}</span>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleCheckVerification}
                      className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      <span>I&apos;ve Verified — Continue</span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleResendVerification}
                      className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors disabled:opacity-60"
                    >
                      Resend Verification Email
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleSignOutClick()}
                      className="w-full py-2 px-4 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      Sign out and use another account
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                      {mode === 'signin' && 'Sign in to CareerPilot'}
                      {mode === 'signup' && 'Create your account'}
                      {mode === 'reset' && 'Reset your password'}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {mode === 'signin' && 'Enter your email and password or continue with Google.'}
                      {mode === 'signup' && 'Create an account to save and customize your career profile.'}
                      {mode === 'reset' && 'Enter your account email and we will send a reset link.'}
                    </p>
                  </div>

                  {mode !== 'reset' && (
                    <div
                      role="tablist"
                      aria-label="Authentication mode"
                      className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'signin'}
                        onClick={() => switchMode('signin')}
                        className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                          mode === 'signin'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'signup'}
                        onClick={() => switchMode('signup')}
                        className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                          mode === 'signup'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Create Account
                      </button>
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  {notice && (
                    <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{notice}</span>
                    </div>
                  )}

                  <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
                    {mode === 'signup' && (
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                        >
                          Full Name
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          required
                          maxLength={120}
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Jordan Rivera"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                      >
                        Email Address
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    {mode !== 'reset' && (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="auth-password"
                            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                          >
                            Password
                          </label>
                          {mode === 'signin' && (
                            <button
                              type="button"
                              onClick={() => switchMode('reset')}
                              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                            >
                              Forgot password?
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            id="auth-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-3.5 pr-10 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    )}

                    {mode === 'signup' && (
                      <div>
                        <label
                          htmlFor="auth-confirm-password"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                        >
                          Confirm Password
                        </label>
                        <input
                          id="auth-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter your password"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || googleLoading}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-teal-600 via-emerald-600 to-sky-600 hover:from-teal-700 hover:via-emerald-700 hover:to-sky-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm shadow-teal-500/20 transition-all disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>
                            {mode === 'signin' && 'Signing in...'}
                            {mode === 'signup' && 'Creating account...'}
                            {mode === 'reset' && 'Sending reset link...'}
                          </span>
                        </>
                      ) : (
                        <span>
                          {mode === 'signin' && 'Sign In'}
                          {mode === 'signup' && 'Create Account'}
                          {mode === 'reset' && 'Send Reset Link'}
                        </span>
                      )}
                    </button>

                    {mode === 'reset' && (
                      <button
                        type="button"
                        onClick={() => switchMode('signin')}
                        className="w-full py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center gap-1.5"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Sign In</span>
                      </button>
                    )}
                  </form>

                  {mode !== 'reset' && (
                    <>
                      <div className="relative flex items-center py-1">
                        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                        <span className="px-3 text-xs text-slate-400 dark:text-slate-500">or</span>
                        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                      </div>

                      <button
                        type="button"
                        disabled={submitting || googleLoading}
                        onClick={handleGoogleLogin}
                        className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-3 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                      >
                        {googleLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Connecting Google...</span>
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                              <path
                                fill="#4285F4"
                                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                              />
                              <path
                                fill="#34A853"
                                d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.14 7.22 24 12 24Z"
                              />
                              <path
                                fill="#FBBC05"
                                d="M5.03 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.02A11.98 11.98 0 0 0 0 11.7c0 1.93.46 3.76 1.02 5.45l4.01-3.14Z"
                              />
                              <path
                                fill="#EA4335"
                                d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.22 0 3.03 2.86 1.02 6.25l4.01 3.14c.98-2.95 3.73-5.14 6.97-5.14Z"
                              />
                            </svg>
                            <span>Continue with Google</span>
                          </>
                        )}
                      </button>
                    </>
                  )}
                </>
              )}

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Protected by Firebase Authentication and strict owner-only Firestore security rules. You can edit or export your profile at any time.
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
