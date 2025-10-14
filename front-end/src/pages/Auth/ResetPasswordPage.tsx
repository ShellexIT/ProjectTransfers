import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthService } from '../../services/authService';
import { handlerResetPassword } from '../../utils/authUtils';
import { Eye, EyeOff } from 'lucide-react';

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

export function ResetPasswordPage() {
  const { handleResetPassword } = useAuthService();
  const navigate = useNavigate();

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (newPassword !== confirm) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    await handlerResetPassword(
      handleResetPassword,
      code,
      newPassword,
      setError,
      setMessage,
      navigate
    );
    setLoading(false);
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
          Enter your reset code and new password
        </p>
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

      <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ marginBottom: 'clamp(1rem, 2vw, 1.25rem)' }}>
          <label htmlFor="reset-code" style={labelStyle}>
            Reset Code
          </label>
          <input
            id="reset-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={loading}
            required
            placeholder="Enter reset code"
            style={{ ...inputStyle, opacity: loading ? 0.6 : 1 }}
            onFocus={(e) => !loading && (e.target.style.borderColor = 'var(--color-ring)')}
            onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
          />
        </div>

        <div style={{ marginBottom: 'clamp(1rem, 2vw, 1.25rem)' }}>
          <label htmlFor="new-password" style={labelStyle}>
            New Password
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="new-password"
              type={showNewPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={loading}
              required
              placeholder="Enter new password"
              style={{ 
                ...inputStyle, 
                opacity: loading ? 0.6 : 1,
                paddingRight: '2.5rem'
              }}
              onFocus={(e) => !loading && (e.target.style.borderColor = 'var(--color-ring)')}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            />
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              disabled={loading}
              style={{
                position: 'absolute',
                right: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: loading ? 'not-allowed' : 'pointer',
                color: 'var(--color-muted-foreground)',
                padding: '0.25rem',
                display: 'flex',
                alignItems: 'center',
                opacity: loading ? 0.5 : 1
              }}
              aria-label={showNewPassword ? "Hide password" : "Show password"}
            >
              {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div style={{ marginBottom: 'clamp(1.25rem, 2.5vw, 1.5rem)' }}>
          <label htmlFor="confirm-password" style={labelStyle}>
            Confirm Password
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={loading}
              required
              placeholder="Confirm new password"
              style={{ 
                ...inputStyle, 
                opacity: loading ? 0.6 : 1,
                paddingRight: '2.5rem'
              }}
              onFocus={(e) => !loading && (e.target.style.borderColor = 'var(--color-ring)')}
              onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              disabled={loading}
              style={{
                position: 'absolute',
                right: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: loading ? 'not-allowed' : 'pointer',
                color: 'var(--color-muted-foreground)',
                padding: '0.25rem',
                display: 'flex',
                alignItems: 'center',
                opacity: loading ? 0.5 : 1
              }}
              aria-label={showConfirmPassword ? "Hide password" : "Show password"}
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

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
          {loading ? 'Resetting...' : 'Reset Password'}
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