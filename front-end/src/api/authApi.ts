import axios, { AxiosError } from "axios";

const api = axios.create({
   // removed the previous: "http://localhost:3000", this was basically trying to hardcode the backend URL
  baseURL: import.meta.env.VITE_API_BASE_URL || "",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});



export interface ErrorResponse {
  error?: string;
}

export function isAxiosError<T = unknown>(error: unknown): error is AxiosError<T> {
  return (
    typeof error === "object" && error !== null &&
    "isAxiosError" in error && (error as AxiosError).isAxiosError === true
  );
}

export function extractErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<ErrorResponse>(error)) {
    return error.response?.data?.error ?? fallback;
  }
  return fallback;
}

export async function registerUser(username: string, email: string, password: string) {
  try {
    const response = await api.post("/api/auth/register", { username, email, password });
    return response.data;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Registration failed.");
    throw new Error(message);
  }
}

export async function loginUser(email: string, password: string) {
  try {
    const response = await api.post("/api/auth/login", { email, password });
    return response.data; 
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Login failed.");
    throw new Error(message);
  }
}

export async function logoutUser() {
  try {
    const response = await api.post("/api/auth/logout");
    return response.data; 
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Logout failed.");
    throw new Error(message);
  }
}

export async function requestPasswordReset(email: string) {
  try {
    const response = await api.post("/api/auth/request-password-reset", { email });
    return response.data;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to request password reset.");
    throw new Error(message);
  }
}

export async function resetPassword(code: string, newPassword: string) {
  try {
    const response = await api.post("/api/auth/reset-password", { code, newPassword });
    return response.data;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to reset password.");
    throw new Error(message);
  }
}

export async function verifyEmail(userId: number, code: string) {
  try {
    const response = await api.post("/api/auth/verify-email", { userId, code });
    return response.data;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Email verification failed.");
    throw new Error(message);
  }
}

export async function resendVerification(userId: number) {
  try {
    const response = await api.post("/api/auth/resend-verification", { userId });
    return response.data;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to resend verification email.");
    throw new Error(message);
  }
}

export async function getCurrentUser() {
  try {
    const response = await api.get("/api/auth/me");
    return response.data;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to fetch current user.");
    throw new Error(message);
  }
}

export async function getUsers(){
  try {
    const response = await api.get("/api/auth/users");
    console.log("Fetched users:", response.data);
    return response.data;
  } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to fetch users.");
    throw new Error(message);
  }
}
export { api };