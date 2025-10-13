import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthService } from '../../services/authService';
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

export function RequestPasswordResetPage() {
  const { handleRequestPasswordReset } = useAuthService();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const data = await handleRequestPasswordReset(email);
      setMessage(data.message || 'Password reset instructions sent to your email!');
      
      // Redirect to reset password page after successful request
      setTimeout(() => {
        navigate('/reset-password');
      }, 1500);
    } catch (err: unknown) {
      if (isAxiosError<ErrorResponse>(err)) {
        setError(err.response?.data?.error || 'Failed to request password reset');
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
            Reset Password
          </h1>
          <p style={{
            color: 'var(--color-muted-foreground)',
            fontSize: 'clamp(0.813rem, 2vw, 0.875rem)'
          }}>
            Enter your email to receive reset instructions
          </p>
        </div>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ marginBottom: 'clamp(1.25rem, 2.5vw, 1.5rem)' }}>
            <label 
              htmlFor="email"
              style={{
                display: 'block',
                fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
                fontWeight: '500',
                color: 'var(--color-foreground)',
                marginBottom: '0.5rem'
              }}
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
              placeholder="Enter your email"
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
              width: '100%',
              padding: 'clamp(0.5rem, 1.5vw, 0.625rem) 1rem',
              fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
              fontWeight: '500',
              color: loading ? 'var(--color-muted-foreground)' : 'var(--color-primary-foreground)',
              backgroundColor: loading ? 'var(--color-muted)' : 'var(--color-primary)',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'opacity 0.2s',
              opacity: loading ? 0.7 : 1
            }}
            onMouseEnter={(e) => {
              if (!loading) e.currentTarget.style.opacity = '0.9';
            }}
            onMouseLeave={(e) => {
              if (!loading) e.currentTarget.style.opacity = '1';
            }}
          >
            {loading ? 'Sending...' : 'Send Reset Instructions'}
          </button>
        </form>

        <div style={{
          marginTop: '1.5rem',
          textAlign: 'center',
          fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
          color: 'var(--color-muted-foreground)'
        }}>
          Remember your password?{' '}
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              navigate('/login');
            }}
            style={{
              color: 'var(--color-primary)',
              textDecoration: 'none',
              fontWeight: '500'
            }}
            onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
            onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
          >
            Sign in
          </a>
        </div>
      </div>
    </div>
  );
}