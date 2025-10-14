import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthService } from '../../services/authService';
import { useAuthContext } from '../../context/authContext';
import { isAxiosError } from '../../utils/axiosUtils';
import type { ErrorResponse } from '../../utils/axiosUtils';

// Extract static styles
const cardStyle = {
  width: '100%',
  maxWidth: '28rem',
  padding: 'clamp(1.5rem, 4vw, 2rem)',
  backgroundColor: 'var(--color-card)',
  borderRadius: 'var(--radius-lg)',
  boxShadow: 'var(--shadow-lg)',
  border: '1px solid var(--color-border)'
};

const inputStyle = {
  width: '100%',
  padding: 'clamp(0.5rem, 1.5vw, 0.625rem) 0.75rem',
  fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--color-border)',
  backgroundColor: 'var(--color-input)',
  color: 'var(--color-foreground)',
  outline: 'none',
  transition: 'border-color 0.2s'
};

const buttonBaseStyle = {
  width: '100%',
  padding: 'clamp(0.5rem, 1.5vw, 0.625rem) 1rem',
  fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
  fontWeight: '500',
  border: 'none',
  borderRadius: 'var(--radius-md)',
  transition: 'opacity 0.2s'
};

export function VerifyEmailPage() {
  const { handleVerifyEmail, handleResendVerification } = useAuthService();
  const { user } = useAuthContext();
  const navigate = useNavigate();

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      setError('No user found in context. Please login or register first.');
      return;
    }
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const data = await handleVerifyEmail(user.id, code);
      setMessage(data.message ?? 'Email verified successfully!');

      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err: unknown) {
      if (isAxiosError<ErrorResponse>(err)) {
        setError(err.response?.data?.error ?? 'Verification failed');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unknown error occurred.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    if (!user) {
      setError('No user found in context. Please login or register first.');
      return;
    }
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const data = await handleResendVerification(user.id);
      setMessage(data.message || 'Verification code resent!');
    } catch (err: unknown) {
      if (isAxiosError<ErrorResponse>(err)) {
        setError(err.response?.data?.error ?? 'Failed to resend code');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unknown error occurred.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
     <div style={{
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--color-background)',
    padding: '1rem'
  }}>
    <div style={cardStyle}>
      <div style={{ marginBottom: 'clamp(1.5rem, 3vw, 2rem)', textAlign: 'center' }}>
        <h1 style={{
          fontSize: 'clamp(1.5rem, 5vw, 2rem)',
          fontWeight: 'bold',
          color: 'var(--color-foreground)',
          marginBottom: '0.5rem',
          fontFamily: 'var(--font-sans)'
        }}>
          Verify Email
        </h1>
        <p style={{
          color: 'var(--color-muted-foreground)',
          fontSize: 'clamp(0.813rem, 2vw, 0.875rem)'
        }}>
          Enter the verification code sent to your email
        </p>
      </div>

      <form onSubmit={onVerify} style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ marginBottom: 'clamp(1.25rem, 2.5vw, 1.5rem)' }}>
          <label 
            htmlFor="verification-code"
            style={{
              display: 'block',
              fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
              fontWeight: '500',
              color: 'var(--color-foreground)',
              marginBottom: '0.5rem'
            }}
          >
            Verification Code
          </label>
          <input
            id="verification-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
            disabled={loading}
            placeholder="Enter verification code"
            style={{ ...inputStyle, opacity: loading ? 0.6 : 1 }}
            onFocus={(e) => !loading && (e.target.style.borderColor = 'var(--color-ring)')}
            onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
          />
        </div>

        {error && (
          <div style={{
            padding: '0.75rem',
            marginBottom: '1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-destructive)',
            color: 'var(--color-destructive-foreground)',
            fontSize: '0.875rem'
          }}>
            {error}
          </div>
        )}

        {message && (
          <div style={{
            padding: '0.75rem',
            marginBottom: '1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-accent)',
            color: 'var(--color-accent-foreground)',
            fontSize: '0.875rem'
          }}>
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            ...buttonBaseStyle,
            color: loading ? 'var(--color-muted-foreground)' : 'var(--color-primary-foreground)',
            backgroundColor: loading ? 'var(--color-muted)' : 'var(--color-primary)',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1,
            marginBottom: '0.75rem'
          }}
          onMouseEnter={(e) => {
            if (!loading) e.currentTarget.style.opacity = '0.9';
          }}
          onMouseLeave={(e) => {
            if (!loading) e.currentTarget.style.opacity = '1';
          }}
        >
          {loading ? 'Verifying...' : 'Verify'}
        </button>

        <button
          type="button"
          onClick={onResend}
          disabled={loading}
          style={{
            ...buttonBaseStyle,
            color: 'var(--color-secondary-foreground)',
            backgroundColor: 'var(--color-secondary)',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1
          }}
          onMouseEnter={(e) => {
            if (!loading) e.currentTarget.style.opacity = '0.9';
          }}
          onMouseLeave={(e) => {
            if (!loading) e.currentTarget.style.opacity = '1';
          }}
        >
          {loading ? 'Sending...' : 'Resend Verification'}
        </button>
      </form>
    </div>
    </div>
  );
}