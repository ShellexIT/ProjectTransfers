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

const microsoftButtonStyle = {
  width: '100%',
  padding: 'clamp(0.5rem, 1.5vw, 0.625rem) 1rem',
  fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
  fontWeight: '500',
  color: '#FFFFFF',
  backgroundColor: '#2F2F2F',
  border: 'none',
  borderRadius: 'var(--radius-md)',
  cursor: 'pointer',
  transition: 'background-color 0.2s',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.75rem'
};

export function RegisterPage() {
  const { handleRegister } = useAuthService();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Handle OAuth callback success/error
  useEffect(() => {
    const loginStatus = searchParams.get('login');
    const errorParam = searchParams.get('error');
    const isNewUser = searchParams.get('new') === 'true';

    if (loginStatus === 'success' && isNewUser) {
      setSuccessMessage('Welcome! Your account has been created.');
      setTimeout(() => navigate('/'), 1500);
    }

    if (errorParam) {
      setError(decodeURIComponent(errorParam));
    }
  }, [searchParams, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setError('');
    setLoading(true);
    
    try {
      await handleRegister(username, email, password);
      navigate('/verify-email');
    } catch (err: unknown) {
      if (isAxiosError<ErrorResponse>(err)) {
        setError(err.response?.data?.error || 'Registration failed');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unknown error occurred.');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleMicrosoftSignUp() {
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
            Create Account
          </h1>
          <p style={{
            color: 'var(--color-muted-foreground)',
            fontSize: 'clamp(0.813rem, 2vw, 0.875rem)'
          }}>
            Sign up to get started
          </p>
        </div>

        {/* Microsoft Sign-Up Button */}
        <button
          type="button"
          onClick={handleMicrosoftSignUp}
          style={microsoftButtonStyle}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1F1F1F'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#2F2F2F'}
        >
          <svg width="21" height="21" viewBox="0 0 21 21" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="10" height="10" fill="#F25022"/>
            <rect x="11" width="10" height="10" fill="#7FBA00"/>
            <rect y="11" width="10" height="10" fill="#00A4EF"/>
            <rect x="11" y="11" width="10" height="10" fill="#FFB900"/>
          </svg>
          Sign up with Microsoft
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

        {/* Local Registration Form */}
        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ marginBottom: 'clamp(1rem, 2vw, 1.25rem)' }}>
            <label 
              htmlFor="username"
              style={{
                display: 'block',
                fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
                fontWeight: '500',
                color: 'var(--color-foreground)',
                marginBottom: '0.5rem'
              }}
            >
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              disabled={loading}
              style={{ ...inputStyle, opacity: loading ? 0.6 : 1 }}
              onFocus={(e) => !loading && (e.target.style.borderColor = 'var(--color-ring)')}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            />
          </div>

          <div style={{ marginBottom: 'clamp(1rem, 2vw, 1.25rem)' }}>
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
              style={{ ...inputStyle, opacity: loading ? 0.6 : 1 }}
              onFocus={(e) => !loading && (e.target.style.borderColor = 'var(--color-ring)')}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            />
          </div>

          <div style={{ marginBottom: 'clamp(1rem, 2vw, 1.25rem)' }}>
            <label 
              htmlFor="password"
              style={{
                display: 'block',
                fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
                fontWeight: '500',
                color: 'var(--color-foreground)',
                marginBottom: '0.5rem'
              }}
            >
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

          <div style={{ marginBottom: 'clamp(1.25rem, 2.5vw, 1.5rem)' }}>
            <label 
              htmlFor="confirmPassword"
              style={{
                display: 'block',
                fontSize: 'clamp(0.813rem, 2vw, 0.875rem)',
                fontWeight: '500',
                color: 'var(--color-foreground)',
                marginBottom: '0.5rem'
              }}
            >
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={loading}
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
              padding: '0.625rem 1rem',
              fontSize: '0.875rem',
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
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div style={{
          marginTop: '1.5rem',
          textAlign: 'center',
          fontSize: '0.875rem',
          color: 'var(--color-muted-foreground)'
        }}>
          Already have an account?{' '}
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