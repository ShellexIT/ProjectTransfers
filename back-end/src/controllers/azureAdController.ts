import { Request, Response } from "express";
import { AzureAdService } from "../services/azureAdService";
import { setSessionCookie, clearSessionCookie } from "../services/sessionService";
import logger from "../config/logger.config";


export class AzureAdController {
  constructor(private readonly azureAdService: AzureAdService) { }


  public async login(req: Request, res: Response): Promise<void> {
    try {
      // Check if Azure AD is configured
      if (!AzureAdService.isConfigured()) {
        res.status(503).json({
          error: "Azure AD authentication is not configured"
        });
        return;
      }

      const returnTo = req.query.returnTo as string | undefined;

      // Generate state parameter (can include return URL)
      const state = returnTo
        ? Buffer.from(JSON.stringify({ returnTo })).toString('base64')
        : undefined;

      // Get authorization URL
      const authUrl = await this.azureAdService.getAuthorizationUrl(state);

      logger.info('[Azure AD] Initiating login flow');

      // Redirect to Microsoft login
      res.redirect(authUrl);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      logger.error('[Azure AD] Login initiation failed:', message);

      res.status(500).json({
        error: "Failed to initiate Azure AD login",
        details: process.env.NODE_ENV === 'development' ? message : undefined
      });
    }
  }

  /**
   * Handle OAuth callback from Microsoft
   * GET /api/auth/azure/callback?code=xxx&state=xxx
   * 
   * Exchanges authorization code for tokens and creates user session
   */
  public async callback(req: Request, res: Response): Promise<void> {
    try {
      const { code, state, error, error_description } = req.query;

      // Handle OAuth errors
      if (error) {
        logger.error('[Azure AD] OAuth error:', error, error_description);

        // Redirect to frontend with error
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:7000';
        const errorMessage = encodeURIComponent(error_description as string || 'Authentication failed');
        res.redirect(`${frontendUrl}/login?error=${errorMessage}`);
        return;
      }

      // Validate code parameter
      if (!code || typeof code !== 'string') {
        res.status(400).json({ error: "Missing authorization code" });
        return;
      }

      logger.info('[Azure AD] Processing callback...');

      // Exchange code for tokens and authenticate user
      const result = await this.azureAdService.handleCallback(
        code,
        state as string | undefined
      );

      // Check for maintenance mode
      const containerModule = await import('../container');
      const { systemSettingsService, sessionRepository } = containerModule.container;
      const maintenanceMode = await systemSettingsService.getSetting('MAINTENANCE_MODE');
      if (maintenanceMode && result.user.role !== 'admin' && result.user.role !== 'superadmin') {
        logger.warn(`[Azure AD] Blocked login for user ${result.user.email} due to Maintenance Mode`);
        await sessionRepository.deleteById(result.sessionToken);
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:7000';
        const errorMessage = encodeURIComponent("System is in maintenance mode. Only administrators can log in right now.");
        res.redirect(`${frontendUrl}/login?error=${errorMessage}`);
        return;
      }

      // Set session cookie with proper expiration
      setSessionCookie(res, result.sessionToken);

      logger.info(`[Azure AD] User authenticated: ${result.user.email} (${result.isNewUser ? 'new' : 'existing'})`);

      // Parse state to get return URL
      let returnTo = '/dashboard'; // Default redirect - changed from '/'
      if (state && typeof state === 'string') {
        try {
          const decoded = JSON.parse(Buffer.from(state, 'base64').toString());
          if (decoded.returnTo && typeof decoded.returnTo === 'string') {
            returnTo = decoded.returnTo;
          }
        } catch (err) {
          // Invalid state, use default
          logger.warn('[Azure AD] Failed to parse state parameter, using default redirect', { error: err });
        }
      }

      //build redirect URL
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:7000';
      const redirectUrl = new URL(returnTo, frontendUrl);

      //add success query params
      redirectUrl.searchParams.set('login', 'success');
      if (result.isNewUser) {
        redirectUrl.searchParams.set('new', 'true');
      }

      //redirect to frontend
      res.redirect(redirectUrl.toString());

    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      logger.error('[Azure AD] Callback failed:', message);

      // Redirect to frontend with error
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:7000';
      const errorMessage = encodeURIComponent(message);
      res.redirect(`${frontendUrl}/login?error=${errorMessage}`);
    }
  }

  /**
   * Logout from Azure AD
   * POST /api/auth/azure/logout
   * 
   * clears session and returns Microsoft logout url
   */
  public async logout(req: Request, res: Response): Promise<void> {
    try {
      // Get session token
      const token = req.cookies["session"];

      // Delete session from database if exists
      if (token) {
        try {
          const logoutContainerModule = await import('../container');
          const { sessionRepository } = logoutContainerModule.container;
          await sessionRepository.deleteById(token);
          logger.info('[Azure AD] Session deleted successfully');
        } catch (error) {
          logger.error('[Azure AD] Failed to delete session:', error);
        }
      }

      // Clear session cookie
      clearSessionCookie(res);

      // Get Microsoft logout URL
      const postLogoutUri = req.query.returnTo as string || process.env.FRONTEND_URL || 'http://localhost:7000';
      const logoutUrl = this.azureAdService.getLogoutUrl(postLogoutUri);

      logger.info('[Azure AD] User logged out');

      // Return logout URL for frontend to redirect
      res.status(200).json({
        success: true,
        message: "Logged out successfully",
        logoutUrl
      });

    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      logger.error('[Azure AD] Logout failed:', message);

      res.status(500).json({
        error: "Failed to logout",
        details: process.env.NODE_ENV === 'development' ? message : undefined
      });
    }
  }

  /**
   * Get current user's Azure AD information
   * GET /api/auth/azure/me
   * 
   * Returns user profile including groups and role
   * Requires authentication
   * 
   */
  public async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const token = req.cookies["session"];

      // No token provided
      if (!token) {
        res.status(401).json({ error: "Not authenticated" });
        return;
      }

      // Get user from session
      const getProfileContainerModule = await import('../container');
      const { sessionRepository, userRepository } = getProfileContainerModule.container;
      const session = await sessionRepository.findById(token);

      if (!session) {
        logger.warn('[Azure AD] Invalid session - clearing cookie');
        clearSessionCookie(res); // ← ADDED THIS LINE
        res.status(401).json({ error: "Invalid session" });
        return;
      }

      //check if session is expired
      const nowSec = Math.floor(Date.now() / 1000);
      if (session.expiresAt < nowSec) {
        logger.warn('[Azure AD] Session expired - clearing cookie');
        await sessionRepository.deleteById(token);
        clearSessionCookie(res);
        res.status(401).json({ error: "Session expired" });
        return;
      }

      // Get user data
      const user = await userRepository.findById(session.userId);

      if (!user) {
        logger.warn('[Azure AD] User not found - cleaning up session');
        await sessionRepository.deleteById(token);
        clearSessionCookie(res); // ← ADDED THIS LINE
        res.status(404).json({ error: "User not found" });
        return;
      }

      // Only return Azure AD user info
      if (user.authProvider !== 'azure_ad') {
        res.status(400).json({
          error: "User is not an Azure AD user",
          authProvider: user.authProvider
        });
        return;
      }

      const getProfileBaseContainerModule = await import('../container');
      const { systemSettingsService } = getProfileBaseContainerModule.container;
      const maintenanceMode = await systemSettingsService.getSetting('MAINTENANCE_MODE');
      if (maintenanceMode && user.role !== 'admin' && user.role !== 'superadmin') {
        logger.warn(`[Azure AD - getProfile] Blocked user ${user.email} due to Maintenance Mode. Access denied.`);
        res.status(503).json({ error: "System is in maintenance mode. Please try again later." });
        return;
      }

      // Everything valid - return user profile
      res.status(200).json({
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          authProvider: user.authProvider,
          azureAdId: user.azureAdId,
          groups: user.azureGroups || [],
          lastLoginAt: user.lastLoginAt,
          createdAt: user.createdAt,
          emailVerified: user.emailVerified,
        }
      });

    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      logger.error('[Azure AD] Failed to get profile:', message);

      res.status(500).json({
        error: "Failed to get profile",
        details: process.env.NODE_ENV === 'development' ? message : undefined
      });
    }
  }

  /**
   * Get Azure AD configuration status (for debugging/admin)
   * GET /api/auth/azure/config
   */
  public async getConfig(req: Request, res: Response): Promise<void> {
    try {
      // Only allow in development or for admin users
      if (process.env.NODE_ENV === 'production') {
        // TODO: Add admin authentication check here
        // For now, block in production
        res.status(403).json({ error: "Forbidden - Admin access required" });
        return;
      }

      const config = this.azureAdService.getConfigurationDetails();

      res.status(200).json({
        configuration: config,
        timestamp: new Date().toISOString()
      });

    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      res.status(500).json({
        error: "Failed to get configuration",
        details: message
      });
    }
  }

  /**
   * Health check endpoint for Azure AD
   * GET /api/auth/azure/health
   */
  public async health(req: Request, res: Response): Promise<void> {
    const isConfigured = AzureAdService.isConfigured();

    res.status(200).json({
      status: "ok",
      service: "Azure AD Authentication",
      azureAdConfigured: isConfigured,
      message: isConfigured
        ? "Azure AD is properly configured"
        : "Azure AD is not configured - missing required environment variables",
      timestamp: new Date().toISOString()
    });
  }
}