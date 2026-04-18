import { Request, Response } from "express";
import { container } from "../container";
import { RegisterDTO } from "../dto/registerDTO";
import { LoginDTO } from "../dto/loginDTO";
import { clearSessionCookie, setSessionCookie } from "../services/sessionService";
import logger from "../config/logger.config";

export class AuthController {

  public async register(req: Request, res: Response): Promise<void> {
    try {
      const dto: RegisterDTO = req.body;
      const user = await container.authService.register(dto);
      const registrationMessage = user.emailVerified
        ? "Registration successful. Your email is already verified."
        : "Registration successful. Check console for verification code.";

      res.status(201).json({
        message: registrationMessage,
        user
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async login(req: Request, res: Response): Promise<void> {
    try {
      const dto: LoginDTO = req.body;
      const { user, sessionToken } = await container.authService.login(dto);

      // Check for maintenance mode
      const maintenanceMode = await container.systemSettingsService.getSetting('MAINTENANCE_MODE');
      if (maintenanceMode && user.role !== 'admin' && user.role !== 'superadmin') {
        logger.warn(`[Login] Blocked login for user ${user.email} due to Maintenance Mode`);
        await container.sessionRepository.deleteById(sessionToken);
        res.status(503).json({ error: "System is in maintenance mode. Only administrators can log in right now." });
        return;
      }

      setSessionCookie(res, sessionToken);

      res.status(200).json({
        message: "Login successful",
        user
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(401).json({ error: message });
    }
  }

  public async logout(req: Request, res: Response): Promise<void> {
    try {
      const token = req.cookies["session"];
      if (token) {
        await container.sessionRepository.deleteById(token);
      }

      clearSessionCookie(res);
      res.status(200).json({ message: "Logged out" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async verifyEmail(req: Request, res: Response): Promise<void> {
    try {
      const { userId, code } = req.body;
      if (!userId || !code) {
        res.status(400).json({ error: "Must provide userId and verification code." });
        return;
      }

      await container.authService.verifyEmailByCode(userId, code);
      res.status(200).json({ message: "Email verified successfully" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async requestPasswordReset(req: Request, res: Response): Promise<void> {
    try {
      const { email } = req.body;
      if (!email) {
        res.status(400).json({ error: "Email is required." });
        return;
      }
      await container.authService.requestPasswordReset(email);
      // Always return the same response regardless of whether the email exists
      // to prevent user enumeration (OWASP A07)
      res.status(200).json({ message: "If this email is registered, a reset code has been sent." });
    } catch (error) {
      res.status(500).json({ error: "An unexpected error occurred." });
    }
  }

  public async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const { code, newPassword } = req.body;
      if (!code || !newPassword) {
        res.status(400).json({ error: "code and newPassword are required." });
        return;
      }
      await container.authService.resetPassword(code, newPassword);
      res.status(200).json({ message: "Password reset successful." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async resendVerification(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.body;
      if (!userId) {
        res.status(400).json({ error: "userId is required." });
        return;
      }
      await container.authService.resendVerification(userId);
      res.status(200).json({ message: "New verification code sent. Check console or email." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(400).json({ error: message });
    }
  }

  public async me(req: Request, res: Response): Promise<void> {
    try {
      const token = req.cookies["session"];

      // No token provided - just return 401 (no cookie to clear)
      if (!token) {
        logger.debug("No session token provided");
        res.status(401).json({ error: "No session token provided" });
        return;
      }

      // Look up session in database
      const session = await container.sessionRepository.findById(token);

      if (!session) {
        logger.warn("Invalid session token - clearing cookie");
        clearSessionCookie(res);
        res.status(401).json({ error: "Invalid session token" });
        return;
      }

      // Check if session is expired
      const nowSec = Math.floor(Date.now() / 1000);
      if (session.expiresAt < nowSec) {
        // Delete expired session from database
        await container.sessionRepository.deleteById(token);

        logger.warn("Session expired - clearing cookie");
        clearSessionCookie(res); // ← ADDED THIS LINE
        res.status(401).json({ error: "Session expired" });
        return;
      }

      // Get user from database
      const user = await container.userRepository.findById(session.userId);

      // User not found - clean up orphaned session
      if (!user) {
        logger.warn("User not found - cleaning up session");
        await container.sessionRepository.deleteById(token);
        clearSessionCookie(res);
        res.status(404).json({ error: "User not found" });
        return;
      }

      const maintenanceMode = await container.systemSettingsService.getSetting('MAINTENANCE_MODE');
      if (maintenanceMode && user.role !== 'admin' && user.role !== 'superadmin') {
        logger.warn(`[Auth Controller - me] Blocked user ${user.email} due to Maintenance Mode. Access denied.`);
        res.status(503).json({ error: "System is in maintenance mode. Please try again later." });
        return;
      }

      // Everything is valid - return user data
      logger.debug("User authenticated:", user.email);
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.status(200).json({ user });

    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      logger.error("Error in /me endpoint:", message);
      res.status(500).json({ error: message });
    }
  }
}
