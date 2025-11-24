import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";

describe("azureAdConfig", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    process.env.NODE_ENV = "test"; // Prevent console logging
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("buildAzureAdConfig", () => {
    test("should build config with all environment variables set", async () => {
      process.env.AZURE_AD_TENANT_ID = "test-tenant-id";
      process.env.AZURE_AD_CLIENT_ID = "test-client-id";
      process.env.AZURE_AD_CLIENT_SECRET = "test-secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://localhost:3000/callback";
      process.env.AZURE_AD_POST_LOGOUT_URI = "http://localhost:3000";
      process.env.AZURE_AD_ALLOWED_GROUPS = "group-1,group-2";
      process.env.AZURE_AD_ADMIN_GROUPS = "admin-group";
      process.env.AZURE_AD_USER_GROUPS = "user-group";
      process.env.AZURE_AD_SESSION_DAYS = "14";

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.isConfigured).toBe(true);
      expect(azureAdConfig.auth.clientId).toBe("test-client-id");
      expect(azureAdConfig.auth.authority).toBe(
        "https://login.microsoftonline.com/test-tenant-id"
      );
      expect(azureAdConfig.accessControl.allowedGroups).toEqual([
        "group-1",
        "group-2",
      ]);
      expect(azureAdConfig.roleMapping.adminGroups).toEqual(["admin-group"]);
      expect(azureAdConfig.session.expiresInDays).toBe(14);
    });

    test("should handle missing configuration gracefully", async () => {
      delete process.env.AZURE_AD_TENANT_ID;
      delete process.env.AZURE_AD_CLIENT_ID;
      delete process.env.AZURE_AD_CLIENT_SECRET;
      delete process.env.AZURE_AD_REDIRECT_URI;

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.isConfigured).toBe(false);
    });

    test("should use default session expiry when invalid", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://localhost:3000/callback";
      process.env.AZURE_AD_SESSION_DAYS = "invalid";

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.session.expiresInDays).toBe(7);
    });

    test("should parse comma-separated groups with whitespace", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "  group-1  , group-2  ,  group-3  ";

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.accessControl.allowedGroups).toEqual([
        "group-1",
        "group-2",
        "group-3",
      ]);
    });

    test("should handle empty group list", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "";

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.accessControl.allowedGroups).toEqual([]);
      expect(azureAdConfig.accessControl.requireGroupMembership).toBe(false);
    });

    test("should use FRONTEND_URL when POST_LOGOUT_URI not set", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://localhost:3000/callback";
      process.env.FRONTEND_URL = "http://frontend:8080";
      delete process.env.AZURE_AD_POST_LOGOUT_URI;

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.auth.postLogoutRedirectUri).toBe(
        "http://frontend:8080"
      );
    });
  });

  describe("validateAzureAdConfig", () => {
    test("should validate complete valid configuration", async () => {
      process.env.AZURE_AD_TENANT_ID = "test-tenant";
      process.env.AZURE_AD_CLIENT_ID = "test-client";
      process.env.AZURE_AD_CLIENT_SECRET = "test-secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS =
        "12345678-1234-1234-1234-123456789abc";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test("should catch missing required fields", async () => {
      process.env.AZURE_AD_TENANT_ID = "";
      process.env.AZURE_AD_CLIENT_ID = "";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain("AZURE_AD_CLIENT_ID is required");
      expect(result.errors).toContain("AZURE_AD_CLIENT_SECRET is required");
      expect(result.errors).toContain("AZURE_AD_TENANT_ID is required");
      expect(result.errors).toContain("AZURE_AD_REDIRECT_URI is required");
    });

    test("should validate redirect URI format", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "ftp://invalid";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain(
        "AZURE_AD_REDIRECT_URI must use http:// or https://"
      );
    });

    test("should catch invalid redirect URI", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "not-a-url";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain(
        "AZURE_AD_REDIRECT_URI is not a valid URL"
      );
    });

    test("should warn about HTTP in production", async () => {
      process.env.NODE_ENV = "production";
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://production.com/callback";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.warnings).toContain(
        "AZURE_AD_REDIRECT_URI should use HTTPS in production"
      );

      process.env.NODE_ENV = "test";
    });

    test("should warn about missing group restrictions", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      delete process.env.AZURE_AD_ALLOWED_GROUPS;

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.warnings).toContain(
        "No group restrictions configured - any Azure AD user can authenticate"
      );
    });

    test("should warn about missing role mappings", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      delete process.env.AZURE_AD_ADMIN_GROUPS;
      delete process.env.AZURE_AD_USER_GROUPS;

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.warnings).toContain(
        "No role mappings configured - all users will have default role"
      );
    });

    test("should warn about invalid group ID format", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "not-a-guid";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.warnings).toContain(
        'Group ID "not-a-guid" does not appear to be a valid GUID'
      );
    });
  });

  describe("mapGroupsToRole", () => {
    test("should return admin role for admin group member", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ADMIN_GROUPS = "admin-group-1,admin-group-2";
      process.env.AZURE_AD_USER_GROUPS = "user-group";

      const { azureAdConfig, mapGroupsToRole } = await import(
        "../../config/azureAdConfig.js"
      );

      const role = mapGroupsToRole(["admin-group-1", "user-group"], azureAdConfig);
      expect(role).toBe("admin");
    });

    test("should return user role for user group member", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ADMIN_GROUPS = "admin-group";
      process.env.AZURE_AD_USER_GROUPS = "user-group-1,user-group-2";

      const { azureAdConfig, mapGroupsToRole } = await import(
        "../../config/azureAdConfig.js"
      );

      const role = mapGroupsToRole(["user-group-1"], azureAdConfig);
      expect(role).toBe("user");
    });

    test("should return default role when no groups match", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ADMIN_GROUPS = "admin-group";
      process.env.AZURE_AD_USER_GROUPS = "user-group";

      const { azureAdConfig, mapGroupsToRole } = await import(
        "../../config/azureAdConfig.js"
      );

      const role = mapGroupsToRole(["other-group"], azureAdConfig);
      expect(role).toBe("user"); // default role
    });

    test("should prioritize admin over user role", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ADMIN_GROUPS = "admin-group";
      process.env.AZURE_AD_USER_GROUPS = "user-group";

      const { azureAdConfig, mapGroupsToRole } = await import(
        "../../config/azureAdConfig.js"
      );

      const role = mapGroupsToRole(
        ["admin-group", "user-group"],
        azureAdConfig
      );
      expect(role).toBe("admin");
    });
  });

  describe("hasGroupAccess", () => {
    test("should allow access when group membership not required", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      delete process.env.AZURE_AD_ALLOWED_GROUPS;

      const { azureAdConfig, hasGroupAccess } = await import(
        "../../config/azureAdConfig.js"
      );

      const hasAccess = hasGroupAccess(["any-group"], azureAdConfig);
      expect(hasAccess).toBe(true);
    });

    test("should allow access for allowed group member", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "allowed-group-1,allowed-group-2";

      const { azureAdConfig, hasGroupAccess } = await import(
        "../../config/azureAdConfig.js"
      );

      const hasAccess = hasGroupAccess(["allowed-group-1"], azureAdConfig);
      expect(hasAccess).toBe(true);
    });

    test("should deny access for non-allowed group member", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "allowed-group";

      const { azureAdConfig, hasGroupAccess } = await import(
        "../../config/azureAdConfig.js"
      );

      const hasAccess = hasGroupAccess(["other-group"], azureAdConfig);
      expect(hasAccess).toBe(false);
    });

    test("should allow access if user in any allowed group", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "group-1,group-2";

      const { azureAdConfig, hasGroupAccess } = await import(
        "../../config/azureAdConfig.js"
      );

      const hasAccess = hasGroupAccess(
        ["other-group", "group-2", "another-group"],
        azureAdConfig
      );
      expect(hasAccess).toBe(true);
    });
  });

  describe("getConfigurationStatus", () => {
    test("should return 'Not Configured' when not configured", async () => {
      delete process.env.AZURE_AD_TENANT_ID;
      delete process.env.AZURE_AD_CLIENT_ID;

      const { azureAdConfig, getConfigurationStatus } = await import(
        "../../config/azureAdConfig.js"
      );

      const status = getConfigurationStatus(azureAdConfig);
      expect(status).toBe("Not Configured");
    });

    test("should return 'Invalid Configuration' when errors exist", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "invalid-url";

      const { azureAdConfig, getConfigurationStatus } = await import(
        "../../config/azureAdConfig.js"
      );

      const status = getConfigurationStatus(azureAdConfig);
      expect(status).toContain("Invalid Configuration");
    });

    test("should return 'Configured with Warnings' when warnings exist", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      delete process.env.AZURE_AD_ALLOWED_GROUPS;

      const { azureAdConfig, getConfigurationStatus } = await import(
        "../../config/azureAdConfig.js"
      );

      const status = getConfigurationStatus(azureAdConfig);
      expect(status).toContain("Configured with Warnings");
    });

    test("should return 'Configured' when valid and no warnings", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS =
        "12345678-1234-1234-1234-123456789abc";
      process.env.AZURE_AD_ADMIN_GROUPS =
        "87654321-4321-4321-4321-cba987654321";
      process.env.AZURE_AD_USER_GROUPS =
        "11111111-2222-3333-4444-555555555555";

      const { azureAdConfig, getConfigurationStatus } = await import(
        "../../config/azureAdConfig.js"
      );

      const status = getConfigurationStatus(azureAdConfig);
      expect(status).toBe("Configured");
    });
  });

  describe("startup logging", () => {
    test("should not log in test environment", async () => {
      const consoleSpy = vi.spyOn(console, "log");
      process.env.NODE_ENV = "test";
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";

      await import("../../config/azureAdConfig.js");

      expect(consoleSpy).not.toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });
});
