/**
 * Map known OAuth/auth error codes to safe, user-facing messages.
 * Never render raw URL parameters as error text — always go through this mapping.
 */

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  auth_failed: 'Authentication failed. Please try again.',
  access_denied: 'Access was denied. Contact your administrator if this persists.',
  invalid_token: 'Your session has expired. Please sign in again.',
  account_disabled: 'Your account has been disabled. Contact your administrator.',
  server_error: 'Something went wrong on our end. Please try again later.',
  network_error: 'Could not reach the server. Check your connection and try again.',
  session_expired: 'Your session has expired. Please sign in again.',
  unknown: 'An unexpected error occurred. Please try again.',
};

export function getSafeAuthErrorMessage(errorParam: string | null): string | null {
  if (!errorParam) return null;

  const decoded = decodeURIComponent(errorParam).toLowerCase().trim();

  // Check for an exact match in our known error codes
  if (AUTH_ERROR_MESSAGES[decoded]) {
    return AUTH_ERROR_MESSAGES[decoded];
  }

  // Fallback: return a generic message, never the raw param
  return AUTH_ERROR_MESSAGES.unknown;
}