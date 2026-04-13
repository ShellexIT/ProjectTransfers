import { Request, Response, NextFunction } from "express";
import { container } from "../container";
import { clearSessionCookie } from "../services/sessionService";
import logger from "../config/logger.config";

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {

    //check the 
    try {
        //get the token
        const token = req.cookies["session"];
        logger.debug(`[Auth Middleware] Session token ${token ? 'present' : 'missing'}`);

        if (!token) {
            res.status(401).json({ error: "Not authenticated: Missing session token" });
            return;
        }


        const session = await container.sessionRepository.findById(token);

        if (!session) {
            logger.warn('[Auth Middleware] Invalid session - clearing cookie');
            res.status(401).json({ error: "Invalid session" });
            return;

        }


        const now = Math.floor(Date.now() / 1000);
        if (session.expiresAt < now) {
            logger.warn('[Auth Middleware] Session expired - clearing cookie');
            res.status(401).json({ error: "Session expired" });

            clearSessionCookie(res);
            return;

        }

        const user = await container.userRepository.findById(session.userId);
        if (!user) {
            logger.warn('[Auth Middleware] User not found - clearing cookie');
            res.status(401).json({ error: "User not found" });
            clearSessionCookie(res);
            return;
        }

        const maintenanceMode = await container.systemSettingsService.getSetting('MAINTENANCE_MODE');
        if (maintenanceMode && user.role !== 'admin' && user.role !== 'superadmin') {
            logger.warn(`[Auth Middleware] Blocked request for user ${user.email} due to Maintenance Mode`);
            res.status(503).json({ error: "System is in maintenance mode. Please try again later." });
            return;
        }

        (req as any).sessionId = session.id;
        (req as any).userId = session.userId;
        (req as any).userRole = user.role;

        next();
    } catch (error) {
        logger.error("Error in authMiddleware:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
}
