import { Request, Response, NextFunction } from "express";
import { container } from "../container";
import logger from "../config/logger.config";

export const requireRoles = (roles: string[]) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = (req as any).userId;
            if (!userId) {
                res.status(401).json({ error: "Not authenticated" });
                return;
            }

            const user = await container.userRepository.findById(userId);
            if (!user) {
                res.status(401).json({ error: "User not found" });
                return;
            }

            if (!roles.includes(user.role)) {
                res.status(403).json({
                    error: `Access denied. ${roles.includes('superadmin') && roles.length === 1 ? 'Superadmin' : 'Admin'} privileges required.`,
                    requiredRole: roles.join(" or "),
                    userRole: user.role
                });
                return;
            }

            (req as any).user = user;
            next();
        } catch (error) {
            logger.error(`Error in requireRoles middleware [${roles.join(',')}]`, error);
            res.status(500).json({ error: "Internal Server Error" });
        }
    };
};

/**
 * Middleware to check if the authenticated user has admin or superadmin role
 * Must be used AFTER authMiddleware
 */
export const adminMiddleware = requireRoles(["admin", "superadmin"]);
