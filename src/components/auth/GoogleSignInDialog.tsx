import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  Mail,
  Lock,
  ChevronRight,
  ExternalLink,
  UserPlus,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface GoogleSignInDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initialIntent?: 'signin' | 'signup' | 'auto';
  onSuccess?: () => void;
}

export const GoogleSignInDialog: React.FC<GoogleSignInDialogProps> = ({
  isOpen,
  onClose,
  initialIntent = 'auto',
  onSuccess,
}) => {
  const { signInWithGoogle } = useAuth();
  const [intent, setIntent] = useState<'signin' | 'signup' | 'auto'>(initialIntent);
  const [optionalEmailHint, setOptionalEmailHint] = useState<string>('');
  const [requireExactEmail, setRequireExactEmail] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [accountNotFound, setAccountNotFound] = useState<boolean>(false);
  const [step, setStep] = useState<'prompt' | 'authorizing' | 'success'>('prompt');
  const titleId = React.useId();
  const descriptionId = React.useId();
  const dialogRef = useDialogA11y(isOpen, onClose, { closeOnEscape: !isSubmitting });

  const savedGoogleEmail = localStorage.getItem('learnco_last_google_email') || '';
  const savedGoogleName = localStorage.getItem('learnco_last_google_name') || '';

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setAccountNotFound(false);
      setStep('prompt');
      setIntent(initialIntent);
      try {
        setOptionalEmailHint(localStorage.getItem('learnco_last_google_email') || '');
      } catch {
        setOptionalEmailHint('');
      }
      setRequireExactEmail(false);
    }
  }, [isOpen, initialIntent]);

  if (!isOpen) return null;

  const handlePopupGoogleAuth = async (forcedIntent?: 'signin' | 'signup' | 'auto', enforcedEmail?: string) => {
    const activeIntent = forcedIntent || intent;
    const expectedEmail = enforcedEmail ? enforcedEmail.trim().toLowerCase() : undefined;

    setIsSubmitting(true);
    setError(null);
    setAccountNotFound(false);
    setStep('authorizing');

    try {
      const result = await signInWithGoogle(
        expectedEmail,
        undefined,
        undefined,
        activeIntent
      );
      if (result === 'redirecting') return;

      setStep('success');
      setTimeout(() => {
        if (onSuccess) onSuccess();
        onClose();
      }, 500);
    } catch (err: any) {
      if (err?.isRedirecting) {
        return;
      }
      setStep('prompt');
      if (err?.notFound || err?.message?.includes('No Learn.co account found')) {
        setAccountNotFound(true);
        if (err?.email) setOptionalEmailHint(err.email);
        setError(err.message || 'No Learn.co account found for this Google email. Create one now?');
      } else {
        setError(err?.message || 'Failed to authenticate with Google. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16132A] dark:bg-[#050507] animate-in fade-in duration-150">
      <div
        ref={dialogRef}
        className="w-full max-w-md max-h-[calc(100vh-2rem)] overflow-y-auto overscroll-contain bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
      >
        {/* Google Header */}
        <div className="p-6 pb-4 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-center">
              <svg className="w-5 h-5" viewBox="0 0 24 24">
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
            </div>
            <div>
              <h3 id={titleId} className="text-base font-bold text-slate-900 dark:text-slate-100">
                {intent === 'signup' ? 'Create Account with Google' : 'Sign in with Google'}
              </h3>
              <p id={descriptionId} className="text-xs text-slate-400">Google OAuth 2.0 Identity Protocol</p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close Google sign-in"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Intent Mode Selector */}
        <div className="px-6 pt-4">
          <div className="p-1 bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setIntent('signin');
                setError(null);
                setAccountNotFound(false);
              }}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                intent === 'signin'
                  ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                  : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In (Existing)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIntent('signup');
                setError(null);
                setAccountNotFound(false);
              }}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                intent === 'signup'
                  ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                  : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Sign Up (New User)</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {error && (
            <div role="alert" aria-live="assertive" className="p-3.5 rounded-2xl bg-rose-50 dark:bg-[#361116] border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="font-semibold leading-relaxed">{error}</span>
              </div>
              {typeof window !== 'undefined' &&
                window.self !== window.top &&
                /google|popup|frame|tab|unauthorized/i.test(error) && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full mt-1 py-2 px-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200 hover:bg-[#FFE0E2] dark:hover:bg-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open App in New Tab for Google Sign-In</span>
                  </a>
                )}
              {accountNotFound && (
                <button
                  type="button"
                  onClick={() => {
                    setIntent('signup');
                    setAccountNotFound(false);
                    setError(null);
                    handlePopupGoogleAuth('signup');
                  }}
                  className="w-full mt-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    Create New Account{optionalEmailHint ? ` with ${optionalEmailHint}` : ''}
                  </span>
                </button>
              )}
            </div>
          )}

          {step === 'authorizing' ? (
            <div className="py-8 text-center space-y-3 animate-in fade-in">
              <div className="w-12 h-12 rounded-full border-3 border-indigo-600 border-t-transparent animate-spin mx-auto" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Opening Google Account Chooser...
              </h4>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Select your Google account in the popup window to verify your cryptographically signed identity token.
              </p>
            </div>
          ) : step === 'success' ? (
            <div className="py-8 text-center space-y-3 animate-in fade-in">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-[#0D2E23] text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Google Authorization Verified!
              </h4>
              <p className="text-xs text-slate-400">Loading your Learn.co workspace...</p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {savedGoogleEmail && (
                  <button
                    type="button"
                    onClick={() => handlePopupGoogleAuth(intent)}
                    className="w-full p-3 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] border-2 border-[#A99DF5] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] transition-colors flex items-center justify-between text-left group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] font-bold text-xs flex items-center justify-center uppercase">
                        {savedGoogleEmail.charAt(0)}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#191536] dark:text-white block group-hover:text-[#6C5CE7] dark:group-hover:text-[#CCFF00]">
                          {savedGoogleName || savedGoogleEmail.split('@')[0]}
                        </span>
                        <span className="text-[11px] text-[#5F5A88] dark:text-[#9494A3]">
                          Recent: {savedGoogleEmail}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[#6C5CE7] dark:text-[#CCFF00] font-bold">
                      <span>{intent === 'signup' ? 'Sign Up' : 'Continue'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </button>
                )}

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireExactEmail}
                      onChange={(e) => setRequireExactEmail(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Verify against a specific Google email address</span>
                  </label>

                  {requireExactEmail && (
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        value={optionalEmailHint}
                        onChange={(e) => setOptionalEmailHint(e.target.value)}
                        placeholder="your.email@gmail.com"
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#18181F] text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-600"
                      />
                    </div>
                  )}
                </div>
              </div>

              {intent === 'signup' && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-[#2F2107] border border-amber-200 dark:border-[#996B15] text-[11px] text-amber-800 dark:text-amber-300 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>New Account Initialization</span>
                  </div>
                  <p className="leading-relaxed">
                    Your account starts cleanly with 0 XP (Level 1 Scholar), tracked daily streaks, and full personalized onboarding.
                  </p>
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181F] border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Google OAuth 2.0 Verification</span>
                </div>
                <p className="leading-relaxed">
                  You can pick any Google account in the popup chooser. Google issues a signed ID token verified directly on our server.
                </p>
              </div>

              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={isSubmitting || (requireExactEmail && !optionalEmailHint.trim())}
                onClick={() =>
                  handlePopupGoogleAuth(
                    intent,
                    requireExactEmail ? optionalEmailHint : undefined
                  )
                }
                className="w-full"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {isSubmitting
                  ? 'Opening Google...'
                  : intent === 'signup'
                  ? 'Continue with Google (Sign Up)'
                  : 'Continue with Google (Sign In)'}
              </Button>
            </>
          )}
        </div>

        {/* Footer info */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-[#18181F] border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-emerald-500" />
            <span>Cryptographic Firebase ID Token Auth</span>
          </span>
          <span className="flex items-center gap-1 text-slate-500">
            <span>Learn.co Privacy</span>
            <ExternalLink className="w-3 h-3" />
          </span>
        </div>
      </div>
    </div>
  );
};
