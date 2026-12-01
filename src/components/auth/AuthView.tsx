import React, { useState } from 'react';
import { PasswordResetFlow } from './PasswordResetFlow';
import {
  LogIn,
  LogOut,
  UserPlus,
  ShieldCheck,
  Zap,
  Flame,
  CheckCircle2,
  AlertCircle,
  Mail,
  Lock,
  User,
  ArrowRight,
  Sparkles,
  GraduationCap,
  Eye,
  EyeOff,
  RefreshCw,
  KeyRound,
  ShieldAlert,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { GoogleSignInDialog } from './GoogleSignInDialog';

interface AuthViewProps {
  initialMode?: 'signin' | 'signup' | 'session';
  /** Token from a /?reset_token=... link; opens the reset flow directly. */
  initialResetToken?: string | null;
  onExitReset?: () => void;
  onNavigateToTab?: (tab: string) => void;
  onExploreGuest?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode = 'signin',
  onNavigateToTab,
  initialResetToken,
  onExitReset,
  onExploreGuest,
}) => {
  const {
    user,
    profile,
    gamification,
    isAuthenticated,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signOut,
    authError,
    clearAuthError,
    refreshUserData,
  } = useAuth();

  const [activeMode, setActiveMode] = useState<'signin' | 'signup' | 'session' | 'reset'>(
    // A valid-looking reset token takes priority over the default tab.
    initialResetToken ? 'reset' : isAuthenticated ? 'session' : initialMode === 'session' ? 'signin' : initialMode
  );

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [accountNotFoundPrompt, setAccountNotFoundPrompt] = useState<boolean>(false);
  const [isGoogleDialogOpen, setIsGoogleDialogOpen] = useState<boolean>(false);

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setAccountNotFoundPrompt(false);
    clearAuthError();

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signInWithEmail(cleanEmail, password);
      setSuccessMessage('Signed in successfully.');
      setTimeout(() => {
        if (onNavigateToTab) onNavigateToTab('dashboard');
      }, 800);
    } catch (err: any) {
      const errMsg = err.message || 'Invalid email or password combination.';
      setLocalError(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setAccountNotFoundPrompt(false);
    clearAuthError();

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (password.length < 8 || password.length > 1024 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setLocalError('Use 8 to 1024 characters, including a letter and a number.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signUpWithEmail(cleanEmail, password, fullName.trim() || cleanEmail.split('@')[0]);
      setSuccessMessage('Account created successfully! Welcome to Learn.co...');
      setTimeout(() => {
        if (onNavigateToTab) onNavigateToTab('dashboard');
      }, 800);
    } catch (err: any) {
      setLocalError(err.message || 'Registration failed. Please try a different email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSuccess = () => {
    setSuccessMessage('Google Account authorized & verified! Loading dashboard...');
    setTimeout(() => {
      if (onNavigateToTab) onNavigateToTab('dashboard');
    }, 800);
  };

  const handleDirectGoogleAuth = async () => {
    setLocalError(null);
    setAccountNotFoundPrompt(false);
    clearAuthError();
    setIsGoogleSubmitting(true);
    try {
      const result = await signInWithGoogle(undefined, undefined, undefined, 'auto');
      if (result === 'signed-in') {
        handleGoogleSuccess();
      } else if (result === 'redirecting') {
        setSuccessMessage('Redirecting to Google Sign-In...');
      }
    } catch (err: any) {
      if (err?.isRedirecting) {
        setSuccessMessage('Redirecting to Google Sign-In...');
        return;
      }
      setLocalError(err?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setIsGoogleSubmitting(false);
    }
  };

  const handleSignOutAction = () => {
    void signOut();
    setSuccessMessage('Signed out on this device.');
    setActiveMode('signin');
    setTimeout(() => {
      setSuccessMessage(null);
    }, 3000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-7 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="text-center space-y-3">
        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#09090B] border border-[#6C5CE7] dark:border-[#8DB300] p-1">
            <img
              src="/logo-mark.png"
              alt="LearnCo Logo"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 border border-[#C8BFEB] dark:border-[#232329] bg-[#F3F0FF] dark:bg-[#09090B] text-[#48436E] dark:text-[#9E9EA9] micro">
          <ShieldCheck className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
          <span>Your learning space</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#191536] dark:text-[#F4F4F6] font-display tracking-tight">
          Welcome to LearnCo
        </h1>
        <p className="text-xs sm:text-sm text-[#48436E] dark:text-[#9E9EA9] max-w-lg mx-auto">
          Sign in or create a LearnCo account to start your session.
        </p>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex justify-center">
        <div className="inline-flex bg-[#F3F0FF] dark:bg-[#09090B] p-1 rounded-xl border border-[#C8BFEB] dark:border-[#232329]">
          <button
            onClick={() => {
              setActiveMode('signin');
              setLocalError(null);
              clearAuthError();
            }}
            className={`px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeMode === 'signin'
                ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
                : 'text-[#48436E] dark:text-[#9E9EA9] hover:text-[#191536] dark:hover:text-[#F4F4F6]'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </button>

          <button
            onClick={() => {
              setActiveMode('signup');
              setLocalError(null);
              clearAuthError();
            }}
            className={`px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeMode === 'signup'
                ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
                : 'text-[#48436E] dark:text-[#9E9EA9] hover:text-[#191536] dark:hover:text-[#F4F4F6]'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Create Account</span>
          </button>

          {isAuthenticated && (
            <button
              onClick={() => {
                setActiveMode('session');
                setLocalError(null);
                clearAuthError();
              }}
              className={`px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeMode === 'session'
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
                  : 'text-[#48436E] dark:text-[#9E9EA9] hover:text-[#191536] dark:hover:text-[#F4F4F6]'
              }`}
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span>Sign Out / Session</span>
            </button>
          )}
        </div>
      </div>

      {/* Success Notification Banner */}
      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-[#0D2E23] border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm flex items-center gap-3 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-semibold">{successMessage}</span>
        </div>
      )}

      {/* Error Banner */}
      {(localError || authError) && (
        <div role="alert" className="p-4 rounded-xl bg-rose-50 dark:bg-[#361116] border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs sm:text-sm space-y-2 animate-in fade-in">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-semibold">{localError || authError}</span>
          </div>
          {typeof window !== 'undefined' &&
            window.self !== window.top &&
            /google|popup|frame|tab|unauthorized/i.test(localError || authError || '') && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 w-full py-2 px-3 rounded-lg bg-white dark:bg-[#16161C] border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200 hover:bg-[#FFE0E2] dark:hover:bg-[#1E1E26] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open App in New Tab for Google Sign-In</span>
              </a>
            )}
          {activeMode === 'signin' && /uses Google Sign-In/i.test(localError || authError || '') && (
            <button
              type="button"
              onClick={handleDirectGoogleAuth}
              disabled={isGoogleSubmitting}
              className="mt-1 w-full min-h-[44px] py-2 px-3 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isGoogleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>
          )}
          {accountNotFoundPrompt && activeMode === 'signin' && !/uses Google Sign-In/i.test(localError || authError || '') && (
            <button
              type="button"
              onClick={() => {
                setActiveMode('signup');
                setAccountNotFoundPrompt(false);
                setLocalError(null);
                clearAuthError();
              }}
              className="mt-1 w-full py-2 px-3 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create New Account with {email || 'this email'}</span>
            </button>
          )}
          {activeMode === 'signup' && /already exists/i.test(localError || authError || '') && (
            <button
              type="button"
              onClick={() => {
                setActiveMode('signin');
                setLocalError(null);
                clearAuthError();
              }}
              className="mt-1 w-full py-2 px-3 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In to Existing Account ({email || 'Enter Password'})</span>
            </button>
          )}
        </div>
      )}

      {/* TAB: SIGN IN */}
      {activeMode === 'signin' && (
        <Card variant="elevated" padding="lg" className="max-w-xl mx-auto space-y-6">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-[#191536] dark:text-[#F4F4F6] flex items-center gap-2">
              <LogIn className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
              <span>Sign in</span>
            </h3>
            <p className="text-xs text-[#48436E] dark:text-[#9E9EA9]">
              Use Google or your email and password to continue.
            </p>
          </div>

          {/* Google Single Sign On */}
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={handleDirectGoogleAuth}
              disabled={isSubmitting || isGoogleSubmitting}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-lg border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#18181F] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] hover:bg-[#F7F5FF] dark:hover:bg-[#1E1E26] disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:cursor-not-allowed text-[#191536] dark:text-[#FFFFFF] font-bold text-xs transition-colors flex items-center justify-center gap-3 cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                />
              </svg>
              <span>{isGoogleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#48436E] dark:text-[#9E9EA9]">
                Platform owner administration requires verified Google sign-in. Password sessions remain available without owner privileges.
              </p>
              <button
                type="button"
                onClick={() => setIsGoogleDialogOpen(true)}
                className="text-[11px] font-semibold text-[#48436E] dark:text-[#9E9EA9] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] whitespace-nowrap cursor-pointer"
              >
                Specific email &rarr;
              </button>
            </div>
            {typeof window !== 'undefined' && window.self !== window.top && (
              <div className="text-right">
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6C5CE7] dark:text-[#CCFF00] hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Open in new tab if preview blocks Google popup</span>
                </a>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E3DFF5] dark:bg-[#232329]" />
            <span className="micro text-[#48436E] dark:text-[#9E9EA9]">
              Or with Email &amp; Password
            </span>
            <div className="h-px flex-1 bg-[#E3DFF5] dark:bg-[#232329]" />
          </div>

          <form onSubmit={handleSignInSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="signin-email" className="text-xs font-bold text-[#191536] dark:text-[#F4F4F6]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#48436E] dark:text-[#71717A]" />
                <input
                  id="signin-email"
                  autoComplete="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm rounded-lg border border-[#C8BFEB] dark:border-[#232329] bg-[#F3F0FF] dark:bg-[#09090B] text-[#191536] dark:text-[#F4F4F6] focus:outline-hidden focus:ring-1 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label htmlFor="signin-password" className="text-xs font-bold text-[#191536] dark:text-[#F4F4F6]">
                  Password
                </label>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#48436E] dark:text-[#71717A]" />
                <input
                  id="signin-password"
                  autoComplete="current-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-9 py-2.5 text-base sm:text-sm rounded-lg border border-[#C8BFEB] dark:border-[#232329] bg-[#F3F0FF] dark:bg-[#09090B] text-[#191536] dark:text-[#F4F4F6] focus:outline-hidden focus:ring-1 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#48436E] dark:text-[#71717A] hover:text-[#191536] dark:hover:text-[#F4F4F6] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isSubmitting}
              className="w-full"
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {isSubmitting ? 'Authenticating...' : 'Sign In to LearnCo'}
            </Button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setActiveMode('reset');
                  setLocalError(null);
                  clearAuthError();
                }}
                className="text-xs font-bold text-[#48436E] dark:text-[#9E9EA9] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] transition-colors cursor-pointer"
              >
                Forgot your password?
              </button>
            </div>

            {onExploreGuest && !isAuthenticated && (
              <div className="pt-3 border-t border-[#C8BFEB] dark:border-[#232329]">
                <button
                  type="button"
                  onClick={onExploreGuest}
                  className="w-full py-2.5 px-4 rounded-lg border border-dashed border-[#6C5CE7] dark:border-[#CCFF00] bg-[#F3F0FF] dark:bg-[#16161C] text-[#6C5CE7] dark:text-[#CCFF00] font-extrabold text-xs flex items-center justify-center gap-2 hover:bg-[#EDE9FE] dark:hover:bg-[#232329] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Explore App as Guest (Nothing Saved)</span>
                </button>
              </div>
            )}
          </form>
        </Card>
      )}

      {/* PASSWORD RESET */}
      {activeMode === 'reset' && (
        <Card variant="elevated" padding="none" className="max-w-xl mx-auto">
          <PasswordResetFlow
            initialToken={initialResetToken}
            onBackToSignIn={() => {
              setActiveMode('signin');
              setLocalError(null);
              onExitReset?.();
            }}
            onResetComplete={() => { void refreshUserData(); }}
          />
        </Card>
      )}

      {/* TAB: CREATE ACCOUNT */}
      {activeMode === 'signup' && (
        <Card variant="elevated" padding="lg" className="max-w-xl mx-auto space-y-6">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-[#191536] dark:text-[#F4F4F6] flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
              <span>Create your LearnCo account</span>
            </h3>
            <p className="text-xs text-[#48436E] dark:text-[#9E9EA9]">
              Create an account to save your mastery profile and streaks.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDirectGoogleAuth}
            disabled={isSubmitting || isGoogleSubmitting}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-lg border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#18181F] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] hover:bg-[#F7F5FF] dark:hover:bg-[#1E1E26] disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:cursor-not-allowed text-[#191536] dark:text-[#FFFFFF] font-bold text-xs transition-colors flex items-center justify-center gap-3 cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            <span>{isGoogleSubmitting ? 'Connecting to Google...' : 'Sign Up with Google'}</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E3DFF5] dark:bg-[#232329]" />
            <span className="micro text-[#48436E] dark:text-[#9E9EA9]">
              Or create with Email
            </span>
            <div className="h-px flex-1 bg-[#E3DFF5] dark:bg-[#232329]" />
          </div>

          <form onSubmit={handleSignUpSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="signup-name" className="text-xs font-bold text-[#191536] dark:text-[#F4F4F6]">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#48436E] dark:text-[#71717A]" />
                <input
                  id="signup-name"
                  autoComplete="name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Alex Vance"
                  className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm rounded-lg border border-[#C8BFEB] dark:border-[#232329] bg-[#F3F0FF] dark:bg-[#09090B] text-[#191536] dark:text-[#F4F4F6] focus:outline-hidden focus:ring-1 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="signup-email" className="text-xs font-bold text-[#191536] dark:text-[#F4F4F6]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#48436E] dark:text-[#71717A]" />
                <input
                  id="signup-email"
                  autoComplete="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex.vance@stanford.edu"
                  className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm rounded-lg border border-[#C8BFEB] dark:border-[#232329] bg-[#F3F0FF] dark:bg-[#09090B] text-[#191536] dark:text-[#F4F4F6] focus:outline-hidden focus:ring-1 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="signup-password" className="text-xs font-bold text-[#191536] dark:text-[#F4F4F6]">
                Create Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#48436E] dark:text-[#71717A]" />
                <input
                  id="signup-password"
                  autoComplete="new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ characters, a letter and a number"
                  className="w-full pl-9 pr-9 py-2.5 text-base sm:text-sm rounded-lg border border-[#C8BFEB] dark:border-[#232329] bg-[#F3F0FF] dark:bg-[#09090B] text-[#191536] dark:text-[#F4F4F6] focus:outline-hidden focus:ring-1 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#48436E] dark:text-[#71717A] hover:text-[#191536] dark:hover:text-[#F4F4F6] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F3F0FF] dark:bg-[#09090B] border border-[#C8BFEB] dark:border-[#232329] text-[11px] text-[#48436E] dark:text-[#9E9EA9] space-y-1">
              <span className="font-bold text-[#191536] dark:text-[#F4F4F6] block">
                Scholar Benefits:
              </span>
              <ul className="list-disc list-inside space-y-0.5">
                <li>+50 XP Welcome Orientation Credit</li>
                <li>Daily Practice Allowance (25 questions/day)</li>
                <li>Omni Copilot &amp; Concept Graph Analytics</li>
              </ul>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isSubmitting}
              className="w-full"
              rightIcon={<Sparkles className="w-4 h-4" />}
            >
              {isSubmitting ? 'Creating Account...' : 'Create LearnCo Account'}
            </Button>

            {onExploreGuest && !isAuthenticated && (
              <div className="pt-3 border-t border-[#C8BFEB] dark:border-[#232329]">
                <button
                  type="button"
                  onClick={onExploreGuest}
                  className="w-full py-2.5 px-4 rounded-lg border border-dashed border-[#6C5CE7] dark:border-[#CCFF00] bg-[#F3F0FF] dark:bg-[#16161C] text-[#6C5CE7] dark:text-[#CCFF00] font-extrabold text-xs flex items-center justify-center gap-2 hover:bg-[#EDE9FE] dark:hover:bg-[#232329] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Explore App as Guest (Nothing Saved)</span>
                </button>
              </div>
            )}
          </form>
        </Card>
      )}

      {/* TAB: SIGN OUT / ACTIVE SESSION */}
      {activeMode === 'session' && (
        <Card variant="elevated" padding="lg" className="max-w-2xl mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-[#C8BFEB] dark:border-[#232329] pb-4">
            <div className="flex items-center gap-3">
              <Avatar
                src={profile?.avatarUrl}
                name={profile?.displayName || profile?.fullName || 'Scholar'}
                size="lg"
              />
              <div>
                <h3 className="text-base font-bold text-[#191536] dark:text-[#F4F4F6]">
                  {profile?.displayName || profile?.fullName || 'Active Scholar'}
                </h3>
                <p className="text-xs text-[#48436E] dark:text-[#9E9EA9]">{user?.email || profile?.email}</p>
              </div>
            </div>

            <Badge variant="primary" size="sm">
              Level {gamification?.level || 1} Active
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[#F3F0FF] dark:bg-[#16161C] border border-[#C8BFEB] dark:border-[#232329]">
              <span className="text-[10px] font-bold text-[#48436E] dark:text-[#9E9EA9] uppercase tracking-wider block">
                Current XP
              </span>
              <span className="text-base font-black text-amber-500 tabular-nums">
                {gamification?.xp ?? 0} XP
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F3F0FF] dark:bg-[#16161C] border border-[#C8BFEB] dark:border-[#232329]">
              <span className="text-[10px] font-bold text-[#48436E] dark:text-[#9E9EA9] uppercase tracking-wider block">
                Daily Streak
              </span>
              <span className="text-base font-black text-orange-500 tabular-nums">
                {gamification?.currentStreak ?? 0} Days
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F3F0FF] dark:bg-[#16161C] border border-[#C8BFEB] dark:border-[#232329]">
              <span className="text-[10px] font-bold text-[#48436E] dark:text-[#9E9EA9] uppercase tracking-wider block">
                Role
              </span>
              <span className="text-base font-black text-[#191536] dark:text-[#F4F4F6] uppercase">
                {profile?.role || user?.role || 'STUDENT'}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border border-rose-200 dark:border-[#8F2833] space-y-3">
            <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-xs">
              <LogOut className="w-4 h-4" />
              <span>Terminate Session & Sign Out</span>
            </div>
            <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">
              Signing out will invalidate your active token on this browser. All your verified XP, streaks, and mistake logs remain safely recorded on the LearnCo server.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={handleSignOutAction}
                className="bg-rose-600 hover:bg-rose-700 text-white hover:text-white"
                leftIcon={<LogOut className="w-4 h-4" />}
              >
                Confirm Sign Out
              </Button>

              <button
                type="button"
                onClick={() => setActiveMode('signin')}
                className="px-4 py-2 rounded-lg text-xs font-bold text-[#48436E] dark:text-[#9E9EA9] hover:bg-[#F3F0FF] dark:hover:bg-[#16161C] transition-all cursor-pointer"
              >
                Switch Account Instead
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* Google Authentication Dialog */}
      <GoogleSignInDialog
        isOpen={isGoogleDialogOpen}
        onClose={() => setIsGoogleDialogOpen(false)}
        initialIntent="auto"
        onSuccess={handleGoogleSuccess}
      />
    </div>
  );
};
