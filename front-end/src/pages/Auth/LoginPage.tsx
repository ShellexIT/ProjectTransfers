import React, { useState, useEffect } from 'react';
import { useAuthService } from '../../services/authService';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { isAxiosError } from '../../utils/axiosUtils';
import type { ErrorResponse } from '../../utils/axiosUtils';

// Extract static styles outside component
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

const labelStyle = {
  display: 'block',
  fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
  fontWeight: '500',
  color: 'var(--color-foreground)',
  marginBottom: '0.5rem'
};

const microsoftButtonStyle = {
  width: '100%',
  padding: 'clamp(0.625rem, 1.5vw, 0.75rem) 1rem',
  fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
  fontWeight: '600',
  color: '#5E5E5E',
  backgroundColor: 'var(--color-card)',
  border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius-md)',
  cursor: 'pointer',
  transition: 'all 0.2s ease',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.75rem',
  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)'
};

export function LoginPage() {
  const { handleLogin } = useAuthService();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Handle OAuth callback success/error
  useEffect(() => {
    const loginStatus = searchParams.get('login');
    const errorParam = searchParams.get('error');
    const isNewUser = searchParams.get('new') === 'true';

    if (loginStatus === 'success') {
      if (isNewUser) {
        setSuccessMessage('Welcome! Your account has been created.');
      } else {
        setSuccessMessage('Welcome back!');
      }
      
      // Redirect to dashboard after showing success message
      setTimeout(() => navigate('/'), 1500);
    }

    if (errorParam) {
      setError(decodeURIComponent(errorParam));
    }
  }, [searchParams, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    setError('');
    setSuccessMessage('');
    setLoading(true);

    try {
      await handleLogin(email, password);
      setSuccessMessage('You have successfully logged in!');
      setTimeout(() => navigate('/'), 1500);
    } catch (err: unknown) {
      if (isAxiosError<ErrorResponse>(err)) {
        setError(err.response?.data?.error || 'Login failed');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unknown error occurred.');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleMicrosoftLogin() {
    // Redirect to backend Azure AD OAuth endpoint
    const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
    window.location.href = `${backendUrl}/api/auth/azure/login`;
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
            Welcome Back
          </h1>
          <p style={{
            color: 'var(--color-muted-foreground)',
            fontSize: 'clamp(0.813rem, 2vw, 0.875rem)'
          }}>
            Sign in to your account
          </p>
        </div>

        {/* Microsoft Sign-In Button */}
        <button
          type="button"
          onClick={handleMicrosoftLogin}
          style={microsoftButtonStyle}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--color-accent)';
            e.currentTarget.style.borderColor = 'var(--color-ring)';
            e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.1)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--color-card)';
            e.currentTarget.style.borderColor = 'var(--color-border)';
            e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.05)';
          }}
        >
          <svg width="21" height="21" viewBox="0 0 21 21" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="10" height="10" fill="#F25022"/>
            <rect x="11" width="10" height="10" fill="#7FBA00"/>
            <rect y="11" width="10" height="10" fill="#00A4EF"/>
            <rect x="11" y="11" width="10" height="10" fill="#FFB900"/>
          </svg>
          Sign in with Microsoft
        </button>

        {/* Divider */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          margin: 'clamp(1.25rem, 2.5vw, 1.5rem) 0',
          gap: '1rem'
        }}>
          <div style={{
            flex: 1,
            height: '1px',
            backgroundColor: 'var(--color-border)'
          }} />
          <span style={{
            color: 'var(--color-muted-foreground)',
            fontSize: 'clamp(0.75rem, 1.8vw, 0.813rem)',
            fontWeight: '500'
          }}>
            OR
          </span>
          <div style={{
            flex: 1,
            height: '1px',
            backgroundColor: 'var(--color-border)'
          }} />
        </div>

        {/* Local Login Form */}
        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ marginBottom: 'clamp(1rem, 2vw, 1.25rem)' }}>
            <label htmlFor="email" style={labelStyle}>
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              style={{ ...inputStyle, opacity: loading ? 0.6 : 1 }}
              onFocus={(e) => !loading && (e.target.style.borderColor = 'var(--color-ring)')}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            />
          </div>

          <div style={{ marginBottom: 'clamp(0.75rem, 1.5vw, 1rem)' }}>
            <label htmlFor="password" style={labelStyle}>
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
              style={{ ...inputStyle, opacity: loading ? 0.6 : 1 }}
              onFocus={(e) => !loading && (e.target.style.borderColor = 'var(--color-ring)')}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            />
          </div>

          <div style={{ 
            marginBottom: 'clamp(1.25rem, 2.5vw, 1.5rem)',
            textAlign: 'right'
          }}>
            <a
              href="/forgot-password"
              onClick={(e) => {
                e.preventDefault();
                navigate('/forgot-password');
              }}
              style={{
                color: 'var(--color-primary)',
                textDecoration: 'none',
                fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
                fontWeight: '500'
              }}
              onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
              onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
            >
              Forgot password?
            </a>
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

          {successMessage && (
            <div style={{
              padding: '0.75rem',
              marginBottom: '1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-accent)',
              color: 'var(--color-accent-foreground)',
              fontSize: '0.875rem'
            }}>
              {successMessage}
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
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}