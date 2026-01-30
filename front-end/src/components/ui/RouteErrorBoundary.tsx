import { useRouteError, isRouteErrorResponse, useNavigate } from "react-router-dom";

/**
 * Error boundary for route-level errors
 */
export default function RouteErrorBoundary() {
  const error = useRouteError();
  const navigate = useNavigate();

  let title = "Something went wrong";
  let message = "An unexpected error occurred. Please try again.";

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = "Page not found";
      message = "The page you're looking for doesn't exist.";
    } else if (error.status === 401) {
      title = "Unauthorized";
      message = "You need to log in to access this page.";
    } else if (error.status === 403) {
      title = "Access denied";
      message = "You don't have permission to view this page.";
    } else if (error.status === 500) {
      title = "Server error";
      message = "Something went wrong on our end. Please try again later.";
    }
  } else if (error instanceof Error) {
    if (error.message.includes("fetch") || error.message.includes("network")) {
      title = "Connection error";
      message = "Unable to connect. Please check your internet connection.";
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--background)" }}
    >
      <div
        className="max-w-md w-full rounded-lg p-8 text-center"
        style={{
          backgroundColor: "var(--card)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        {/* Error Icon */}
        <div
          className="mx-auto w-16 h-16 rounded-full flex items-center justify-center mb-6"
          style={{ backgroundColor: "var(--destructive)", opacity: 0.15 }}
        >
          <svg
            className="w-8 h-8"
            style={{ color: "var(--destructive)" }}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>

        <h1
          className="text-2xl font-semibold mb-2"
          style={{ color: "var(--foreground)" }}
        >
          {title}
        </h1>
        <p className="mb-6" style={{ color: "var(--muted-foreground)" }}>
          {message}
        </p>

        <div className="flex gap-3 justify-center">
          <button
            onClick={() => navigate("/dashboard")}
            className="px-4 py-2 rounded-md text-sm font-medium transition-colors"
            style={{
              backgroundColor: "transparent",
              border: "1px solid var(--border)",
              color: "var(--foreground)",
            }}
          >
            Go to Dashboard
          </button>
          <button
            onClick={() => navigate(0)}
            className="px-4 py-2 rounded-md text-sm font-medium transition-colors"
            style={{
              backgroundColor: "var(--primary)",
              color: "var(--primary-foreground)",
            }}
          >
            Try Again
          </button>
        </div>
      </div>
    </div>
  );
}