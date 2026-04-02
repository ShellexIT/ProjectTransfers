import React, { useState, useEffect, useRef } from 'react';
import { useAuthService } from '../../services/authService';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { isAxiosError } from '../../utils/axiosUtils';
import { getSafeAuthErrorMessage } from '../../utils/authErrors';
import { useToast } from '../../components/ui/Toaster';
import type { ErrorResponse } from '../../utils/axiosUtils';

export function LoginPage() {
  const { handleLogin } = useAuthService();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const loginStatus = searchParams.get('login');
    const errorParam = searchParams.get('error');
    const isNewUser = searchParams.get('new') === 'true';

    if (loginStatus === 'success') {
      const message = isNewUser
        ? 'Welcome! Your account has been created.'
        : 'Welcome back!';
      addToast(message, 'success');
      redirectTimerRef.current = setTimeout(() => navigate('/'), 1200);
    }

    if (errorParam) {
      const safeMessage = getSafeAuthErrorMessage(errorParam);
      if (safeMessage) {
        setError(safeMessage);
      }
    }
  }, [searchParams, navigate, addToast]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await handleLogin(email, password);
      addToast('You have successfully signed in!', 'success');
      redirectTimerRef.current = setTimeout(() => navigate('/'), 1200);
    } catch (err: unknown) {
      if (isAxiosError<ErrorResponse>(err)) {
        setError(err.response?.data?.error || 'Login failed. Please check your credentials.');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleMicrosoftLogin() {
    const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
    window.location.href = `${backendUrl}/api/auth/azure/login`;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div
        className={[
          'w-full max-w-md',
          'p-[clamp(1.5rem,4vw,2rem)]',
          'bg-card rounded-lg shadow-lg',
          'border border-border',
        ].join(' ')}
      >
        {/* Header */}
        <div className="mb-[clamp(1.5rem,3vw,2rem)] text-center">
          <h1 className="text-[clamp(1.5rem,5vw,2rem)] font-bold text-foreground mb-2 font-sans">
            Welcome Back
          </h1>
          <p className="text-muted-foreground text-[clamp(0.813rem,2vw,0.875rem)]">
            Sign in to your account
          </p>
        </div>

        {/* Microsoft Sign-In Button — Issue #5: uses foreground token instead of hardcoded gray */}
        <button
          type="button"
          onClick={handleMicrosoftLogin}
          className={[
            'w-full py-[clamp(0.625rem,1.5vw,0.75rem)] px-4',
            'text-[clamp(0.813rem,2vw,0.875rem)] font-semibold',
            'text-foreground bg-card',
            'border border-border rounded-md',
            'cursor-pointer',
            'flex items-center justify-center gap-3',
            'shadow-sm',
            'transition-all duration-200',
            'hover:bg-hovering hover:border-hovering-border hover:shadow-md',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            'active:scale-[0.98]',
          ].join(' ')}
        >
          <svg width="21" height="21" viewBox="0 0 21 21" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect width="10" height="10" fill="#F25022" />
            <rect x="11" width="10" height="10" fill="#7FBA00" />
            <rect y="11" width="10" height="10" fill="#00A4EF" />
            <rect x="11" y="11" width="10" height="10" fill="#FFB900" />
          </svg>
          Sign in with Microsoft
        </button>

        {/* Divider */}
        <div className="flex items-center my-[clamp(1.25rem,2.5vw,1.5rem)] gap-4">
          <div className="flex-1 h-px bg-border" />
          <span className="text-muted-foreground text-[clamp(0.75rem,1.8vw,0.813rem)] font-medium select-none">
            OR
          </span>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* Local Login Form */}
        <form onSubmit={onSubmit} className="flex flex-col">
          {/* Email field */}
          <div className="mb-[clamp(1rem,2vw,1.25rem)]">
            <label
              htmlFor="email"
              className="block text-[clamp(0.813rem,2vw,0.875rem)] font-medium text-foreground mb-2"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              autoComplete="email"
              className={[
                'w-full py-[clamp(0.5rem,1.5vw,0.625rem)] px-3',
                'text-[clamp(0.813rem,2vw,0.875rem)]',
                'rounded-md border border-border',
                'bg-input text-foreground',
                'outline-none transition-colors duration-200',
                'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30',
                'disabled:opacity-60 disabled:cursor-not-allowed',
              ].join(' ')}
            />
          </div>

          <div className="mb-[clamp(0.75rem,1.5vw,1rem)]">
            <label
              htmlFor="password"
              className="block text-[clamp(0.813rem,2vw,0.875rem)] font-medium text-foreground mb-2"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                autoComplete="current-password"
                className={[
                  'w-full py-[clamp(0.5rem,1.5vw,0.625rem)] px-3 pr-10',
                  'text-[clamp(0.813rem,2vw,0.875rem)]',
                  'rounded-md border border-border',
                  'bg-input text-foreground',
                  'outline-none transition-colors duration-200',
                  'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30',
                  'disabled:opacity-60 disabled:cursor-not-allowed',
                ].join(' ')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
                className={[
                  'absolute right-2 top-1/2 -translate-y-1/2',
                  'p-1 rounded-sm',
                  'text-muted-foreground hover:text-foreground',
                  'transition-colors duration-150',
                  'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                ].join(' ')}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  /* Eye-off icon */
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                  </svg>
                ) : (
                  /* Eye icon */
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Forgot password */}
          <div className="mb-[clamp(1.25rem,2.5vw,1.5rem)] text-right">
            <a
              href="/forgot-password"
              onClick={(e) => {
                e.preventDefault();
                navigate('/forgot-password');
              }}
              className={[
                'text-primary text-[clamp(0.813rem,2vw,0.875rem)] font-medium',
                'no-underline hover:underline',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                'rounded-sm',
              ].join(' ')}
            >
              Forgot password?
            </a>
          </div>

          {/* Inline error — persistent validation errors stay here, not in toasts */}
          {error && (
            <div
              role="alert"
              className={[
                'p-3 mb-4 rounded-md',
                'bg-red-50 dark:bg-red-950/50',
                'border border-red-200 dark:border-red-800',
                'text-red-800 dark:text-red-200',
                'text-sm',
              ].join(' ')}
            >
              {error}
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            className={[
              'w-full py-[clamp(0.5rem,1.5vw,0.625rem)] px-4',
              'text-[clamp(0.813rem,2vw,0.875rem)] font-medium',
              'rounded-md border-none cursor-pointer',
              'transition-all duration-200',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              loading
                ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-70'
                : 'bg-primary text-primary-foreground hover:brightness-110 hover:shadow-md active:scale-[0.98]',
            ].join(' ')}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}