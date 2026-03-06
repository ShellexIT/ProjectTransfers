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
            logger.warn('[Azure AD Auth] Invalid session - clearing cookie');
            res.status(401).json({ error: "Invalid session" });
            return;
            
        }

        
        const now  = Math.floor(Date.now() / 1000);
        if (session.expiresAt < now) {
            logger.warn('[Azure AD Auth] Session expired - clearing cookie');
            res.status(401).json({ error: "Session expired" });
            
            clearSessionCookie(res);
            return;
            
        }
        (req as any).sessionId = session.id;
        (req as any).userId = session.userId;
        
        next();
    } catch (error) {
        logger.error("Error in authMiddleware:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
}
