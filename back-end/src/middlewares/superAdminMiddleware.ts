import { requireRoles } from "./adminMiddleware";

/**
 * Middleware to check if the authenticated user has superadmin role
 * Must be used AFTER authMiddleware
 */
export const superAdminMiddleware = requireRoles(["superadmin"]);

