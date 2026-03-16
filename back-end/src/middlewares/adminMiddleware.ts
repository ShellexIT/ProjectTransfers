import { Request, Response, NextFunction } from "express";
import { container } from "../container";
import logger from "../config/logger.config";

/**
 * Middleware to check if the authenticated user has admin role
 * Must be used AFTER authMiddleware
 */
export async function adminMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        // authMiddleware should have already set userId
        const userId = (req as any).userId;

        if (!userId) {
            res.status(401).json({ error: "Not authenticated" });
            return;
        }

        // Fetch user from database to check role
        const user = await container.userRepository.findById(userId);

        if (!user) {
            res.status(401).json({ error: "User not found" });
            return;
        }

        // Check if user has admin or superadmin role
        if (user.role !== "admin" && user.role !== "superadmin") {
            res.status(403).json({
                error: "Access denied. Admin privileges required.",
                requiredRole: "admin or superadmin",
                userRole: user.role
            });
            return;
        }

        // User is admin, attach user object to request for convenience
        (req as any).user = user;

        next();
    } catch (error) {
        logger.error("Error in adminMiddleware:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
}
