import { describe, test, expect, beforeEach, vi } from "vitest";
import type { ConfidentialClientApplication } from "@azure/msal-node";
import type { Client } from "@microsoft/microsoft-graph-client";

// Mock MSAL first
const mockMsalClient = {
  getAuthCodeUrl: vi.fn(),
  acquireTokenByCode: vi.fn(),
};

vi.mock("@azure/msal-node", () => ({
  ConfidentialClientApplication: vi.fn(() => mockMsalClient),
}));

// Mock Graph Client
const mockGraphClient = {
  api: vi.fn(() => mockGraphClient),
  select: vi.fn(() => mockGraphClient),
  filter: vi.fn(() => mockGraphClient),
  top: vi.fn(() => mockGraphClient),
  get: vi.fn(),
};

vi.mock("@microsoft/microsoft-graph-client", () => ({
  Client: {
    init: vi.fn(() => mockGraphClient),
  },
}));

// Mock Azure AD config - all values must be inlined because vi.mock is hoisted
vi.mock("../../config/azureAdConfig.js", () => ({
  azureAdConfig: {
    isConfigured: true,
    auth: {
      clientId: "test-client-id",
      clientSecret: "test-secret",
      authority: "https://login.microsoftonline.com/test-tenant",
      redirectUri: "http://localhost:3000/callback",
      postLogoutRedirectUri: "http://localhost:3000",
    },
    graph: {
      endpoint: "https://graph.microsoft.com/v1.0",
      scopes: ["openid", "profile", "email", "User.Read", "GroupMember.Read.All"],
    },
    session: {
      expiresInDays: 7,
    },
    accessControl: {
      allowedGroups: ["group-1"],
      requireGroupMembership: true,
    },
    roleMapping: {
      adminGroups: ["admin-group"],
      userGroups: ["user-group"],
      defaultRole: "user",
    },
    validation: {
      validateIssuer: true,
      issuer: "https://login.microsoftonline.com/test-tenant/v2.0",
      audience: "test-client-id",
    },
  },
  hasGroupAccess: vi.fn((groups: string[]) => groups.includes("group-1")),
  mapGroupsToRole: vi.fn((groups: string[]) => 
    groups.includes("admin-group") ? "admin" : "user"
  ),
}));

import { AzureAdService } from "../../services/azureAdService.js";
import { azureAdConfig, hasGroupAccess, mapGroupsToRole } from "../../config/azureAdConfig.js";

describe("AzureAdService", () => {
  let service: AzureAdService;
  let mockUserRepo: any;
  let mockSessionRepo: any;

  beforeEach(() => {
    vi.clearAllMocks();

    // Reset mockGraphClient.get
    mockGraphClient.get.mockReset();

    mockUserRepo = {
      findByAzureAdId: vi.fn(),
      createAzureAdUser: vi.fn(),
      updateAzureAdUser: vi.fn(),
      findById: vi.fn(),
    };

    mockSessionRepo = {
      createSession: vi.fn(),
    };

    service = new AzureAdService(mockUserRepo, mockSessionRepo);
  });

  describe("constructor", () => {
    test("should initialize successfully with valid config", () => {
      expect(service).toBeDefined();
    });

    test("should throw error when Azure AD is not configured", () => {
      // Temporarily set isConfigured to false
      const originalConfigured = azureAdConfig.isConfigured;
      azureAdConfig.isConfigured = false;

      expect(() => new AzureAdService(mockUserRepo, mockSessionRepo)).toThrow(
        "Azure AD is not configured"
      );

      // Restore
      azureAdConfig.isConfigured = originalConfigured;
    });
  });

  describe("getAuthorizationUrl", () => {
    test("should generate authorization URL with state", async () => {
      const expectedUrl = "https://login.microsoftonline.com/authorize?state=abc123";
      mockMsalClient.getAuthCodeUrl.mockResolvedValue(expectedUrl);

      const url = await service.getAuthorizationUrl("custom-state");

      expect(url).toBe(expectedUrl);
      expect(mockMsalClient.getAuthCodeUrl).toHaveBeenCalledWith(
        expect.objectContaining({
          scopes: azureAdConfig.graph.scopes,
          redirectUri: azureAdConfig.auth.redirectUri,
          state: "custom-state",
          prompt: "select_account",
        })
      );
    });

    test("should generate authorization URL without state", async () => {
      const expectedUrl = "https://login.microsoftonline.com/authorize";
      mockMsalClient.getAuthCodeUrl.mockResolvedValue(expectedUrl);

      const url = await service.getAuthorizationUrl();

      expect(url).toBe(expectedUrl);
      expect(mockMsalClient.getAuthCodeUrl).toHaveBeenCalled();
    });
  });

  describe("handleCallback", () => {
    const mockTokenResponse = {
      accessToken: "access-token-123",
      idTokenClaims: {
        oid: "azure-user-id-123",
        preferred_username: "test@example.com",
        email: "test@example.com",
      },
    };

    const mockProfile = {
      id: "azure-user-id-123",
      displayName: "Test User",
      mail: "test@example.com",
      userPrincipalName: "test@example.com",
    };

    const mockGroups = [
      { id: "group-1", displayName: "Test Group" },
      { id: "user-group", displayName: "User Group" },
    ];

    beforeEach(() => {
      mockMsalClient.acquireTokenByCode.mockResolvedValue(mockTokenResponse);
      mockGraphClient.get.mockResolvedValueOnce(mockProfile).mockResolvedValueOnce({ value: mockGroups });
      mockSessionRepo.createSession.mockResolvedValue(undefined);
    });

    test("should create new user on first login", async () => {
      mockUserRepo.findByAzureAdId.mockResolvedValue(null);
      mockUserRepo.createAzureAdUser.mockResolvedValue({
        id: 1,
        email: "test@example.com",
        username: "test",
        displayName: "Test User",
        role: "user",
        azureAdId: "azure-user-id-123",
      });

      const result = await service.handleCallback("auth-code-123");

      expect(result.isNewUser).toBe(true);
      expect(result.user.email).toBe("test@example.com");
      expect(mockUserRepo.createAzureAdUser).toHaveBeenCalled();
    });

    test("should update existing user on subsequent login", async () => {
      const existingUser = {
        id: 1,
        email: "test@example.com",
        username: "test",
        displayName: "Test User",
        role: "user",
        azureAdId: "azure-user-id-123",
      };

      mockUserRepo.findByAzureAdId.mockResolvedValue(existingUser);
      mockUserRepo.updateAzureAdUser.mockResolvedValue(existingUser);

      const result = await service.handleCallback("auth-code-123");

      expect(result.isNewUser).toBe(false);
      expect(mockUserRepo.updateAzureAdUser).toHaveBeenCalled();
    });

    test("should throw error if access token is missing", async () => {
      mockMsalClient.acquireTokenByCode.mockResolvedValue({ accessToken: null });

      await expect(service.handleCallback("auth-code-123")).rejects.toThrow(
        "Failed to acquire access token"
      );
    });

    test("should throw error if oid is missing from token", async () => {
      mockMsalClient.acquireTokenByCode.mockResolvedValue({
        accessToken: "token",
        idTokenClaims: { email: "test@example.com" },
      });

      await expect(service.handleCallback("auth-code-123")).rejects.toThrow(
        "Invalid token claims"
      );
    });

    test("should throw error if user has no group access", async () => {
      (hasGroupAccess as any).mockReturnValueOnce(false);

      await expect(service.handleCallback("auth-code-123")).rejects.toThrow(
        "Access denied"
      );
    });

    test("should create session token", async () => {
      const existingUser = {
        id: 1,
        email: "test@example.com",
        username: "test",
        displayName: "Test User",
        role: "user",
        azureAdId: "azure-user-id-123",
      };

      mockUserRepo.findByAzureAdId.mockResolvedValue(existingUser);
      mockUserRepo.updateAzureAdUser.mockResolvedValue(existingUser);

      const result = await service.handleCallback("auth-code-123");

      expect(result.sessionToken).toBeDefined();
      expect(result.sessionToken).toHaveLength(64); // 32 bytes hex
      expect(mockSessionRepo.createSession).toHaveBeenCalled();
    });
  });

  describe("getLogoutUrl", () => {
    test("should generate logout URL with custom redirect", () => {
      const customRedirect = "http://localhost:3000/goodbye";
      const logoutUrl = service.getLogoutUrl(customRedirect);

      expect(logoutUrl).toContain("logout");
      expect(logoutUrl).toContain(encodeURIComponent(customRedirect));
    });

    test("should generate logout URL with default redirect", () => {
      const logoutUrl = service.getLogoutUrl();

      expect(logoutUrl).toContain("logout");
      expect(logoutUrl).toContain(
        encodeURIComponent(azureAdConfig.auth.postLogoutRedirectUri)
      );
    });
  });

  describe("static isConfigured", () => {
    test("should return true when Azure AD is configured", () => {
      expect(AzureAdService.isConfigured()).toBe(true);
    });

    test("should return false when Azure AD is not configured", () => {
      const originalConfigured = azureAdConfig.isConfigured;
      azureAdConfig.isConfigured = false;

      expect(AzureAdService.isConfigured()).toBe(false);

      azureAdConfig.isConfigured = originalConfigured;
    });
  });

  describe("getConfigurationDetails", () => {
    test("should return configuration details", () => {
      const config = service.getConfigurationDetails();

      expect(config).toHaveProperty("isConfigured");
      expect(config).toHaveProperty("clientId");
      expect(config).toHaveProperty("redirectUri");
      expect(config.clientId).toBe(azureAdConfig.auth.clientId);
    });
  });

  describe("getUserTransitiveGroups", () => {
    test("should fetch transitive groups successfully", async () => {
      const mockGroups = [
        { id: "group-1", displayName: "Group 1" },
        { id: "group-2", displayName: "Group 2" },
      ];

      mockGraphClient.get.mockResolvedValue({ value: mockGroups });

      const result = await service.getUserTransitiveGroups("access-token");

      expect(result).toEqual(mockGroups);
      expect(mockGraphClient.api).toHaveBeenCalledWith('/me/transitiveMemberOf/microsoft.graph.group');
    });

    test("should fallback to direct groups on error", async () => {
      const mockDirectGroups = { value: [{ id: "group-1", displayName: "Group 1" }] };

      // First call fails (transitive), second succeeds (direct)
      mockGraphClient.get
        .mockRejectedValueOnce(new Error("API Error"))
        .mockResolvedValueOnce(mockDirectGroups);

      const result = await service.getUserTransitiveGroups("access-token");

      expect(result).toEqual(mockDirectGroups.value);
    });
  });

  describe("refreshUserGroups", () => {
    test("should log message about group refresh", async () => {
      const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

      mockUserRepo.findById.mockResolvedValue({
        id: 1,
        authProvider: "azure_ad",
        azureAdId: "azure-123",
      });

      await service.refreshUserGroups(1);

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("Group refresh")
      );

      consoleSpy.mockRestore();
    });

    test("should throw error for non-Azure AD user", async () => {
      mockUserRepo.findById.mockResolvedValue({
        id: 1,
        authProvider: "local",
        azureAdId: null,
      });

      await expect(service.refreshUserGroups(1)).rejects.toThrow(
        "User is not an Azure AD user"
      );
    });

    test("should throw error if user not found", async () => {
      mockUserRepo.findById.mockResolvedValue(null);

      await expect(service.refreshUserGroups(1)).rejects.toThrow(
        "User is not an Azure AD user"
      );
    });
  });

  describe("private methods coverage", () => {
    test("should extract username from email", async () => {
      mockUserRepo.findByAzureAdId.mockResolvedValue(null);
      mockUserRepo.createAzureAdUser.mockResolvedValue({
        id: 1,
        email: "test.user@example.com",
        username: "test_user",
        displayName: "Test User",
        role: "user",
        azureAdId: "azure-123",
      });

      mockMsalClient.acquireTokenByCode.mockResolvedValue({
        accessToken: "token",
        idTokenClaims: {
          oid: "azure-123",
          email: "test.user@example.com",
        },
      });

      mockGraphClient.get
        .mockResolvedValueOnce({
          id: "azure-123",
          displayName: "Test User",
          mail: "test.user@example.com",
          userPrincipalName: "test.user@example.com",
        })
        .mockResolvedValueOnce({ value: [{ id: "group-1", displayName: "Group" }] });

      await service.handleCallback("code");

      expect(mockUserRepo.createAzureAdUser).toHaveBeenCalledWith(
        expect.objectContaining({
          username: expect.any(String),
        })
      );
    });
  });
});
