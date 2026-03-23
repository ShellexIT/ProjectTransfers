import { redirect } from "react-router-dom";
import { requireAuthLoader } from "./authLoader";

/**
 * Loader for admin-only routes
 * Checks if user is authenticated AND has admin role
 */
export async function requireAdminLoader() {
    // First check if user is authenticated
    const user = await requireAuthLoader();

    // If redirected (not authenticated), the redirect will happen
    if (!user || typeof user !== "object") {
        return user; // This is actually a redirect
    }

    // Check if user has admin role
    if (user.role !== "admin" && user.role !== "superadmin") {
        console.warn("Access denied: User is not an admin or superadmin");
        // Redirect non-admin users to dashboard
        return redirect("/dashboard");
    }

    // User is authenticated and is admin/superadmin
    return user;
}
