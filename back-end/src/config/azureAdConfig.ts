interface AzureAdAuthConfig {
  clientId: string;
  clientSecret: string;
  authority: string;
  redirectUri: string;
  postLogoutRedirectUri: string;
}

interface AzureAdGraphConfig {
  endpoint: string;
  scopes: string[];
}

interface AzureAdAccessControl {
  allowedGroups: string[];
  requireGroupMembership: boolean;
}

interface AzureAdRoleMapping {
  adminGroups: string[];
  userGroups: string[];
  defaultRole: string;
}

interface AzureAdSessionConfig {
  expiresInDays: number;
}

interface AzureAdValidationConfig {
  validateIssuer: boolean;
  issuer: string;
  audience: string;
}

export interface AzureAdConfiguration {
  auth: AzureAdAuthConfig;
  graph: AzureAdGraphConfig;
  accessControl: AzureAdAccessControl;
  roleMapping: AzureAdRoleMapping;
  session: AzureAdSessionConfig;
  validation: AzureAdValidationConfig;
  isConfigured: boolean;
}

function parseCommaSeparatedEnv(value: string | undefined): string[] {
  if (!value || value.trim() === '') {
    return [];
  }
  return value.split(',').map(item => item.trim()).filter(item => item !== '');
}

function buildAzureAdConfig(): AzureAdConfiguration {
  const tenantId = process.env.AZURE_AD_TENANT_ID || '';
  const clientId = process.env.AZURE_AD_CLIENT_ID || '';
  const clientSecret = process.env.AZURE_AD_CLIENT_SECRET || '';
  const redirectUri = process.env.AZURE_AD_REDIRECT_URI || '';

  const allowedGroups = parseCommaSeparatedEnv(process.env.AZURE_AD_ALLOWED_GROUPS);
  const adminGroups = parseCommaSeparatedEnv(process.env.AZURE_AD_ADMIN_GROUPS);
  const userGroups = parseCommaSeparatedEnv(process.env.AZURE_AD_USER_GROUPS);

  const sessionDays = Number.parseInt(process.env.AZURE_AD_SESSION_DAYS || '7', 10);

  return {
    auth: {
      clientId,
      clientSecret,
      authority: `https://login.microsoftonline.com/${tenantId}`,
      redirectUri,
      postLogoutRedirectUri: process.env.AZURE_AD_POST_LOGOUT_URI || process.env.FRONTEND_URL || 'http://localhost:7000',
    },
    graph: {
      endpoint: 'https://graph.microsoft.com/v1.0',
      scopes: ['openid', 'profile', 'email', 'User.Read', 'GroupMember.Read.All'],
    },
    accessControl: {
      allowedGroups,
      requireGroupMembership: allowedGroups.length > 0,
    },
    roleMapping: {
      adminGroups,
      userGroups,
      defaultRole: 'user',
    },
    session: {
      expiresInDays: Number.isNaN(sessionDays) ? 7 : sessionDays,
    },
    validation: {
      validateIssuer: true,
      issuer: `https://login.microsoftonline.com/${tenantId}/v2.0`,
      audience: clientId,
    },
    isConfigured: !!(clientId && clientSecret && tenantId && redirectUri),
  };
}

export interface ConfigValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate required fields purely from the config object.
 * Extracts tenantId from config.auth.authority so the check is self-contained
 * and is not affected by process.env leaking across tests.
 */
function validateRequiredFields(config: AzureAdConfiguration, errors: string[]): void {
  if (!config.auth.clientId) {
    errors.push('AZURE_AD_CLIENT_ID is required');
  }
  if (!config.auth.clientSecret) {
    errors.push('AZURE_AD_CLIENT_SECRET is required');
  }
  // Derive tenantId from authority instead of re-reading process.env.
  // authority = "https://login.microsoftonline.com/<tenantId>"
  const tenantId = config.auth.authority
    .replace('https://login.microsoftonline.com/', '')
    .replace(/\/$/, '');
  if (!tenantId) {
    errors.push('AZURE_AD_TENANT_ID is required');
  }
  if (!config.auth.redirectUri) {
    errors.push('AZURE_AD_REDIRECT_URI is required');
  }
}

function validateRedirectUri(redirectUri: string, errors: string[]): void {
  if (!redirectUri) return;
  try {
    const url = new URL(redirectUri);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      errors.push('AZURE_AD_REDIRECT_URI must use http:// or https://');
    }
  } catch {
    errors.push('AZURE_AD_REDIRECT_URI is not a valid URL');
  }
}

function addProductionWarnings(config: AzureAdConfiguration, warnings: string[]): void {
  if (process.env.NODE_ENV !== 'production') return;
  if (config.auth.redirectUri.startsWith('http://')) {
    warnings.push('AZURE_AD_REDIRECT_URI should use HTTPS in production');
  }
  if (!config.accessControl.requireGroupMembership) {
    warnings.push('AZURE_AD_ALLOWED_GROUPS is not set - all authenticated users will be allowed');
  }
}

function addGeneralWarnings(config: AzureAdConfiguration, warnings: string[]): void {
  if (!config.accessControl.requireGroupMembership) {
    warnings.push('No group restrictions configured - any Azure AD user can authenticate');
  }
  const hasNoRoleMappings =
    config.roleMapping.adminGroups.length === 0 &&
    config.roleMapping.userGroups.length === 0;
  if (hasNoRoleMappings) {
    warnings.push('No role mappings configured - all users will have default role');
  }
}

function validateGroupIds(config: AzureAdConfiguration, warnings: string[]): void {
  const allGroups = [
    ...config.accessControl.allowedGroups,
    ...config.roleMapping.adminGroups,
    ...config.roleMapping.userGroups,
  ];
  const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  for (const groupId of allGroups) {
    if (!guidPattern.test(groupId)) {
      warnings.push(`Group ID "${groupId}" does not appear to be a valid GUID`);
    }
  }
}

export function validateAzureAdConfig(config: AzureAdConfiguration): ConfigValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  validateRequiredFields(config, errors);
  validateRedirectUri(config.auth.redirectUri, errors);
  addProductionWarnings(config, warnings);
  addGeneralWarnings(config, warnings);
  validateGroupIds(config, warnings);

  return { valid: errors.length === 0, errors, warnings };
}

export function mapGroupsToRole(userGroups: string[], config: AzureAdConfiguration): string {
  const isAdmin = config.roleMapping.adminGroups.some(g => userGroups.includes(g));
  if (isAdmin) return 'admin';
  const isUser = config.roleMapping.userGroups.some(g => userGroups.includes(g));
  if (isUser) return 'user';
  return config.roleMapping.defaultRole;
}

export function hasGroupAccess(userGroups: string[], config: AzureAdConfiguration): boolean {
  if (!config.accessControl.requireGroupMembership) return true;
  return config.accessControl.allowedGroups.some(g => userGroups.includes(g));
}

export function getConfigurationStatus(config: AzureAdConfiguration): string {
  if (!config.isConfigured) return 'Not Configured';
  const validation = validateAzureAdConfig(config);
  if (!validation.valid) return `Invalid Configuration (${validation.errors.length} errors)`;
  if (validation.warnings.length > 0) return `Configured with Warnings (${validation.warnings.length})`;
  return 'Configured';
}

export const azureAdConfig = buildAzureAdConfig();

if (process.env.NODE_ENV !== 'test') {
  const status = getConfigurationStatus(azureAdConfig);
  console.log(`[Azure AD] Configuration Status: ${status}`);

  if (azureAdConfig.isConfigured) {
    const validation = validateAzureAdConfig(azureAdConfig);
    if (validation.errors.length > 0) {
      console.error('[Azure AD] Configuration Errors:');
      validation.errors.forEach(error => console.error(`  ❌ ${error}`));
    }
    if (validation.warnings.length > 0) {
      console.warn('[Azure AD] Configuration Warnings:');
      validation.warnings.forEach(warning => console.warn(`  ⚠️  ${warning}`));
    }
    if (validation.valid) {
      console.log('[Azure AD] Configuration Details:');
      console.log(`  Tenant ID: ${process.env.AZURE_AD_TENANT_ID}`);
      console.log(`  Client ID: ${azureAdConfig.auth.clientId}`);
      console.log(`  Redirect URI: ${azureAdConfig.auth.redirectUri}`);
      console.log(`  Group Restrictions: ${azureAdConfig.accessControl.requireGroupMembership ? 'Enabled' : 'Disabled'}`);
      console.log(`  Allowed Groups: ${azureAdConfig.accessControl.allowedGroups.length}`);
      console.log(`  Admin Groups: ${azureAdConfig.roleMapping.adminGroups.length}`);
      console.log(`  User Groups: ${azureAdConfig.roleMapping.userGroups.length}`);
    }
  } else {
    console.log('[Azure AD] Azure AD authentication is disabled (missing required configuration)');
  }
}