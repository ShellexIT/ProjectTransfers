// azureAdConfig.test.ts
// Tests live at: src/tests/config/azureAdConfig.test.ts
import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";

describe("azureAdConfig", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    // Start each test with a completely clean slate — no Azure AD vars at all.
    // Individual tests opt-in to the vars they need.
    process.env = {
      ...originalEnv,
      NODE_ENV: "test", // Prevent startup console logging
    };
    delete process.env.AZURE_AD_TENANT_ID;
    delete process.env.AZURE_AD_CLIENT_ID;
    delete process.env.AZURE_AD_CLIENT_SECRET;
    delete process.env.AZURE_AD_REDIRECT_URI;
    delete process.env.AZURE_AD_POST_LOGOUT_URI;
    delete process.env.AZURE_AD_ALLOWED_GROUPS;
    delete process.env.AZURE_AD_ADMIN_GROUPS;
    delete process.env.AZURE_AD_USER_GROUPS;
    delete process.env.AZURE_AD_SESSION_DAYS;
    delete process.env.FRONTEND_URL;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  // ── buildAzureAdConfig ────────────────────────────────────────────────────
  describe("buildAzureAdConfig", () => {
    test("builds a fully-populated config from env vars", async () => {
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
      expect(azureAdConfig.accessControl.allowedGroups).toEqual(["group-1", "group-2"]);
      expect(azureAdConfig.roleMapping.adminGroups).toEqual(["admin-group"]);
      expect(azureAdConfig.session.expiresInDays).toBe(14);
    });

    test("isConfigured is false when required env vars are absent", async () => {
      // All Azure AD vars already deleted in beforeEach
      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.isConfigured).toBe(false);
    });

    test("falls back to default session expiry (7) when value is non-numeric", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://localhost:3000/callback";
      process.env.AZURE_AD_SESSION_DAYS = "invalid";

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.session.expiresInDays).toBe(7);
    });

    test("trims whitespace when parsing comma-separated groups", async () => {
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

    test("empty group list disables group membership requirement", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "";

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.accessControl.allowedGroups).toEqual([]);
      expect(azureAdConfig.accessControl.requireGroupMembership).toBe(false);
    });

    test("uses FRONTEND_URL as post-logout redirect when POST_LOGOUT_URI is unset", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "http://localhost:3000/callback";
      process.env.FRONTEND_URL = "http://frontend:8080";

      const { azureAdConfig } = await import("../../config/azureAdConfig.js");

      expect(azureAdConfig.auth.postLogoutRedirectUri).toBe("http://frontend:8080");
    });
  });

  // ── validateAzureAdConfig ─────────────────────────────────────────────────
  describe("validateAzureAdConfig", () => {
    test("valid → no errors", async () => {
      process.env.AZURE_AD_TENANT_ID = "test-tenant";
      process.env.AZURE_AD_CLIENT_ID = "test-client";
      process.env.AZURE_AD_CLIENT_SECRET = "test-secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "12345678-1234-1234-1234-123456789abc";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test("all required fields missing → four distinct errors", async () => {
      // All vars deleted in beforeEach; no additional setup needed.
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

    test("ftp redirect URI → protocol error", async () => {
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

    test("non-URL redirect URI → invalid URL error", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "not-a-url";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain("AZURE_AD_REDIRECT_URI is not a valid URL");
    });

    test("http redirect URI in production → HTTPS warning", async () => {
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
    });

    test("no allowed groups → open-access warning", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.warnings).toContain(
        "No group restrictions configured - any Azure AD user can authenticate"
      );
    });

    test("no role mappings → default-role warning", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";

      const { azureAdConfig, validateAzureAdConfig } = await import(
        "../../config/azureAdConfig.js"
      );
      const result = validateAzureAdConfig(azureAdConfig);

      expect(result.warnings).toContain(
        "No role mappings configured - all users will have default role"
      );
    });

    test("non-GUID group ID → format warning", async () => {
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

  // ── mapGroupsToRole ───────────────────────────────────────────────────────
  describe("mapGroupsToRole", () => {
    async function setupRoleConfig() {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ADMIN_GROUPS = "admin-group-1,admin-group-2";
      process.env.AZURE_AD_USER_GROUPS = "user-group-1,user-group-2";
      return import("../../config/azureAdConfig.js");
    }

    test("admin group membership → 'admin' role", async () => {
      const { azureAdConfig, mapGroupsToRole } = await setupRoleConfig();
      expect(mapGroupsToRole(["admin-group-1", "user-group-1"], azureAdConfig)).toBe("admin");
    });

    test("user group membership (no admin) → 'user' role", async () => {
      const { azureAdConfig, mapGroupsToRole } = await setupRoleConfig();
      expect(mapGroupsToRole(["user-group-1"], azureAdConfig)).toBe("user");
    });

    test("no matching groups → default role", async () => {
      const { azureAdConfig, mapGroupsToRole } = await setupRoleConfig();
      expect(mapGroupsToRole(["other-group"], azureAdConfig)).toBe("user");
    });

    test("admin takes priority when user is in both admin and user groups", async () => {
      const { azureAdConfig, mapGroupsToRole } = await setupRoleConfig();
      expect(mapGroupsToRole(["admin-group-1", "user-group-1"], azureAdConfig)).toBe("admin");
    });
  });

  // ── hasGroupAccess ────────────────────────────────────────────────────────
  describe("hasGroupAccess", () => {
    test("allows any user when group membership is not required", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";

      const { azureAdConfig, hasGroupAccess } = await import(
        "../../config/azureAdConfig.js"
      );
      expect(hasGroupAccess(["any-group"], azureAdConfig)).toBe(true);
    });

    test("allows member of an allowed group", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "allowed-group-1,allowed-group-2";

      const { azureAdConfig, hasGroupAccess } = await import(
        "../../config/azureAdConfig.js"
      );
      expect(hasGroupAccess(["allowed-group-1"], azureAdConfig)).toBe(true);
    });

    test("denies user not in any allowed group", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "allowed-group";

      const { azureAdConfig, hasGroupAccess } = await import(
        "../../config/azureAdConfig.js"
      );
      expect(hasGroupAccess(["other-group"], azureAdConfig)).toBe(false);
    });

    test("allows user who belongs to at least one allowed group", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "group-1,group-2";

      const { azureAdConfig, hasGroupAccess } = await import(
        "../../config/azureAdConfig.js"
      );
      expect(hasGroupAccess(["other-group", "group-2", "another"], azureAdConfig)).toBe(true);
    });
  });

  // ── getConfigurationStatus ────────────────────────────────────────────────
  describe("getConfigurationStatus", () => {
    test("'Not Configured' when required vars are absent", async () => {
      const { azureAdConfig, getConfigurationStatus } = await import(
        "../../config/azureAdConfig.js"
      );
      expect(getConfigurationStatus(azureAdConfig)).toBe("Not Configured");
    });

    test("'Invalid Configuration' when errors exist", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "invalid-url";

      const { azureAdConfig, getConfigurationStatus } = await import(
        "../../config/azureAdConfig.js"
      );
      expect(getConfigurationStatus(azureAdConfig)).toContain("Invalid Configuration");
    });

    test("'Configured with Warnings' when warnings exist", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";

      const { azureAdConfig, getConfigurationStatus } = await import(
        "../../config/azureAdConfig.js"
      );
      expect(getConfigurationStatus(azureAdConfig)).toContain("Configured with Warnings");
    });

    test("'Configured' when valid and no warnings", async () => {
      process.env.AZURE_AD_TENANT_ID = "tenant";
      process.env.AZURE_AD_CLIENT_ID = "client";
      process.env.AZURE_AD_CLIENT_SECRET = "secret";
      process.env.AZURE_AD_REDIRECT_URI = "https://localhost:3000/callback";
      process.env.AZURE_AD_ALLOWED_GROUPS = "12345678-1234-1234-1234-123456789abc";
      process.env.AZURE_AD_ADMIN_GROUPS = "87654321-4321-4321-4321-cba987654321";
      process.env.AZURE_AD_USER_GROUPS = "11111111-2222-3333-4444-555555555555";

      const { azureAdConfig, getConfigurationStatus } = await import(
        "../../config/azureAdConfig.js"
      );
      expect(getConfigurationStatus(azureAdConfig)).toBe("Configured");
    });
  });

  // ── Startup logging ───────────────────────────────────────────────────────
  describe("startup logging", () => {
    test("does not log anything in test environment", async () => {
      const consoleSpy = vi.spyOn(console, "log");
      // NODE_ENV=test is already set in beforeEach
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