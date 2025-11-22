import { ConfidentialClientApplication, AuthorizationUrlRequest, AuthorizationCodeRequest } from "@azure/msal-node";
import { Client } from "@microsoft/microsoft-graph-client";
import { azureAdConfig, hasGroupAccess, mapGroupsToRole } from "../config/azureAdConfig";
import { UserRepository, AzureAdUserData } from "../repositories/userRepository";
import { SessionRepository } from "../repositories/sessionRepository";
import { randomBytes } from "crypto";

/**
 * Azure AD user profile from Microsoft Graph
 */
export interface AzureAdProfile {
  id: string; // Object ID (oid)
  displayName: string;
  mail: string;
  userPrincipalName: string;
  givenName?: string;
  surname?: string;
}

/**
 * Azure AD group from Microsoft Graph
 */
export interface AzureAdGroup {
  id: string;
  displayName: string;
}

/**
 * Login result
 */
export interface AzureAdLoginResult {
  user: {
    id: number;
    email: string;
    username: string;
    displayName: string;
    role: string;
    azureAdId: string;
    groups: string[];
  };
  sessionToken: string;
  isNewUser: boolean;
}

/**
 * Azure AD Authentication Service
 * Handles OAuth flow, token exchange, and user provisioning
 */
export class AzureAdService {
  private msalClient: ConfidentialClientApplication;

  constructor(
    private readonly userRepo: UserRepository,
    private readonly sessionRepo: SessionRepository
  ) {
    // Validate configuration before initializing MSAL
    if (!azureAdConfig.isConfigured) {
      throw new Error('Azure AD is not configured. Please set required environment variables.');
    }

    // Initialize MSAL Confidential Client
    this.msalClient = new ConfidentialClientApplication({
      auth: {
        clientId: azureAdConfig.auth.clientId,
        authority: azureAdConfig.auth.authority,
        clientSecret: azureAdConfig.auth.clientSecret,
      },
      system: {
        loggerOptions: {
          loggerCallback: (level, message, containsPii) => {
            if (containsPii) return;
            if (process.env.NODE_ENV === 'development') {
              console.log(`[MSAL] ${message}`);
            }
          },
          piiLoggingEnabled: false,
          logLevel: process.env.NODE_ENV === 'development' ? 3 : 1, // Verbose in dev
        },
      },
    });
  }

  /**
   * Generate the Azure AD login URL for the user to visit
   */
  public async getAuthorizationUrl(state?: string): Promise<string> {
    const authCodeUrlParameters: AuthorizationUrlRequest = {
      scopes: azureAdConfig.graph.scopes,
      redirectUri: azureAdConfig.auth.redirectUri,
      state: state || this.generateState(),
      prompt: 'select_account', // Always show account selector
    };

    const authUrl = await this.msalClient.getAuthCodeUrl(authCodeUrlParameters);
    return authUrl;
  }

  /**
   * Handle OAuth callback - exchange code for tokens and authenticate user
   */
  public async handleCallback(code: string, state?: string): Promise<AzureAdLoginResult> {
    // Exchange authorization code for tokens
    const tokenRequest: AuthorizationCodeRequest = {
      code,
      scopes: azureAdConfig.graph.scopes,
      redirectUri: azureAdConfig.auth.redirectUri,
    };

    const tokenResponse = await this.msalClient.acquireTokenByCode(tokenRequest);

    if (!tokenResponse || !tokenResponse.accessToken) {
      throw new Error('Failed to acquire access token');
    }

    // Extract user info from token claims
    const idTokenClaims = tokenResponse.idTokenClaims as any;
    const azureAdId = idTokenClaims.oid; // Object ID
    const email = idTokenClaims.preferred_username || idTokenClaims.email;

    if (!azureAdId || !email) {
      throw new Error('Invalid token claims - missing oid or email');
    }

    // Fetch user profile and groups from Microsoft Graph
    const [profile, groups] = await Promise.all([
      this.getUserProfile(tokenResponse.accessToken),
      this.getUserGroups(tokenResponse.accessToken),
    ]);

    // Extract group IDs
    const groupIds = groups.map(g => g.id);

    // Check if user has access based on group membership
    if (!hasGroupAccess(groupIds, azureAdConfig)) {
      throw new Error('Access denied: User is not a member of any allowed groups');
    }

    // Map groups to role
    const role = mapGroupsToRole(groupIds, azureAdConfig);

    // Check if user already exists
    let user = await this.userRepo.findByAzureAdId(azureAdId);
    let isNewUser = false;

    if (!user) {
      // Create new user
      isNewUser = true;
      const userData: AzureAdUserData = {
        azureAdId,
        email: profile.mail || profile.userPrincipalName,
        username: this.extractUsernameFromEmail(profile.mail || profile.userPrincipalName),
        displayName: profile.displayName,
        groups: groupIds,
        role,
      };

      user = await this.userRepo.createAzureAdUser(userData);
      console.log(`[Azure AD] New user created: ${user.email} (${user.id})`);
    } else {
      // Update existing user (sync profile and groups)
      user = await this.userRepo.updateAzureAdUser(azureAdId, {
        email: profile.mail || profile.userPrincipalName,
        displayName: profile.displayName,
        groups: groupIds,
        role,
      });
      console.log(`[Azure AD] User updated: ${user.email} (${user.id})`);
    }

    // Create session
    const sessionToken = await this.createSessionForUser(user.id);

    return {
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName || user.username,
        role: user.role,
        azureAdId: user.azureAdId!,
        groups: groupIds,
      },
      sessionToken,
      isNewUser,
    };
  }

  /**
   * Get user profile from Microsoft Graph
   */
  private async getUserProfile(accessToken: string): Promise<AzureAdProfile> {
    const client = this.createGraphClient(accessToken);

    try {
      const user = await client
        .api('/me')
        .select('id,displayName,mail,userPrincipalName,givenName,surname')
        .get();

      return user as AzureAdProfile;
    } catch (error: any) {
      console.error('[Azure AD] Failed to fetch user profile:', error.message);
      throw new Error('Failed to fetch user profile from Microsoft Graph');
    }
  }

  /**
   * Get user's group memberships from Microsoft Graph
   */
  private async getUserGroups(accessToken: string): Promise<AzureAdGroup[]> {
    const client = this.createGraphClient(accessToken);

    try {
      // Get groups the user is a member of
      const response = await client
        .api('/me/memberOf')
        .select('id,displayName')
        .filter("securityEnabled eq true") // Only security groups
        .top(999) // Max groups to fetch
        .get();

      const groups: AzureAdGroup[] = response.value || [];
      
      console.log(`[Azure AD] User is member of ${groups.length} groups`);
      
      return groups;
    } catch (error: any) {
      console.error('[Azure AD] Failed to fetch user groups:', error.message);
      
      // If we can't fetch groups, return empty array
      // This allows login but with no group-based permissions
      console.warn('[Azure AD] Continuing with empty groups - user may have limited access');
      return [];
    }
  }

  /**
   * Get user's transitive group memberships (includes nested groups)
   * This is more comprehensive but requires GroupMember.Read.All permission
   */
  public async getUserTransitiveGroups(accessToken: string): Promise<AzureAdGroup[]> {
    const client = this.createGraphClient(accessToken);

    try {
      const response = await client
        .api('/me/transitiveMemberOf/microsoft.graph.group')
        .select('id,displayName')
        .top(999)
        .get();

      return response.value || [];
    } catch (error: any) {
      console.error('[Azure AD] Failed to fetch transitive groups:', error.message);
      // Fallback to direct groups
      return this.getUserGroups(accessToken);
    }
  }

  /**
   * Get logout URL
   */
  public getLogoutUrl(postLogoutRedirectUri?: string): string {
    const redirectUri = postLogoutRedirectUri || azureAdConfig.auth.postLogoutRedirectUri;
    return `${azureAdConfig.auth.authority}/oauth2/v2.0/logout?post_logout_redirect_uri=${encodeURIComponent(redirectUri)}`;
  }

  /**
   * Validate if Azure AD is properly configured
   */
  public static isConfigured(): boolean {
    return azureAdConfig.isConfigured;
  }

  /**
   * Get configuration details (for debugging/admin)
   */
  public getConfigurationDetails(): any {
    return {
      isConfigured: azureAdConfig.isConfigured,
      tenantId: process.env.AZURE_AD_TENANT_ID,
      clientId: azureAdConfig.auth.clientId,
      redirectUri: azureAdConfig.auth.redirectUri,
      groupRestrictions: azureAdConfig.accessControl.requireGroupMembership,
      allowedGroups: azureAdConfig.accessControl.allowedGroups.length,
      adminGroups: azureAdConfig.roleMapping.adminGroups.length,
      userGroups: azureAdConfig.roleMapping.userGroups.length,
    };
  }

  // ============================================================================
  // PRIVATE HELPER METHODS
  // ============================================================================

  /**
   * Create Microsoft Graph client with access token
   */
  private createGraphClient(accessToken: string): Client {
    return Client.init({
      authProvider: (done) => {
        done(null, accessToken);
      },
    });
  }

  /**
   * Create session for authenticated user
   */
  private async createSessionForUser(userId: number): Promise<string> {
    const token = randomBytes(32).toString("hex");
    const expiresInSeconds = azureAdConfig.session.expiresInDays * 24 * 60 * 60;
    const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

    await this.sessionRepo.createSession({
      id: token,
      userId,
      expiresAt,
    });

    return token;
  }

  /**
   * Generate random state parameter for OAuth
   */
  private generateState(): string {
    return randomBytes(16).toString('hex');
  }

  /**
   * Extract username from email address
   */
  private extractUsernameFromEmail(email: string): string {
    const parts = email.split('@');
    return parts[0].replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  /**
   * Refresh user's group memberships and role
   * Call this periodically or on important actions to keep groups in sync
   */
  public async refreshUserGroups(userId: number): Promise<void> {
    const user = await this.userRepo.findById(userId);
    
    if (!user || user.authProvider !== 'azure_ad' || !user.azureAdId) {
      throw new Error('User is not an Azure AD user');
    }

    // Note: This requires a valid access token
    // In practice, you'd need to implement token caching/refresh
    // For now, groups are refreshed on each login
    console.log(`[Azure AD] Group refresh for user ${userId} - groups are synced on each login`);
  }
}