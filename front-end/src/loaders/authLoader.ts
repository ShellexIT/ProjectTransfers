import { redirect } from "react-router-dom";
import { getCurrentUser } from "../api/authApi";
import { isAxiosError } from "../utils/axiosUtils";
import type { ErrorResponse } from "../utils/axiosUtils";

// Cache the auth check result to prevent multiple calls
let cachedAuthCheck: Promise<any> | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 100; // 100ms cache to prevent parallel requests

async function getAuthStatus() {
  const now = Date.now();
  
  // If we have a cached promise that's still fresh, return it
  if (cachedAuthCheck && (now - cacheTimestamp) < CACHE_DURATION) {
    return cachedAuthCheck;
  }

  // Create new auth check
  cacheTimestamp = now;
  cachedAuthCheck = getCurrentUser()
    .then(data => ({ user: data.user, error: null }))
    .catch(error => ({ user: null, error }));

  return cachedAuthCheck;
}

export async function requireAuthLoader() {
  try {
    const { user } = await getAuthStatus();

    if (user) {
      return user;
    }

    // No user found, redirect to login
    return redirect("/login");
  } catch (error: unknown) {
    if (isAxiosError<ErrorResponse>(error)) {
      console.error("Authentication error:", error.response?.data?.error || "Unauthorized access.");
    } else if (error instanceof Error) {
      console.error("Unexpected error:", error.message);
    } else {
      console.error("Unknown error occurred.");
    }

    // Error occurred, redirect to login
    return redirect("/login");
  }
}

export async function requireNotAuthLoader() {
  try {
    const { user } = await getAuthStatus();

    // If the user is authenticated, redirect them to the dashboard
    if (user) {
      return redirect("/dashboard");
    }
  } catch (error: unknown) {
    // User not authenticated, allow access to the page
    if (isAxiosError<ErrorResponse>(error)) {
      console.error("User not authenticated:", error.response?.data?.error);
    }
  }

  return null;
}

// Helper to clear cache (call this on logout)
export function clearAuthCache() {
  cachedAuthCheck = null;
  cacheTimestamp = 0;
}