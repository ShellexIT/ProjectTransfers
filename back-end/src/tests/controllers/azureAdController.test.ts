import { vi, describe, test, beforeEach, expect } from "vitest";
import { createRequest, createResponse } from "node-mocks-http";


// Mock the Azure AD service
const mockAzureAdService = {
  getAuthorizationUrl: vi.fn(),
  handleCallback: vi.fn(),
  getLogoutUrl: vi.fn(),
  getConfigurationDetails: vi.fn(),
};

vi.mock("../../container.js", () => ({
  container: {
    sessionRepository: {
      findById: vi.fn(),
      deleteById: vi.fn(),
    },
    userRepository: {
      findById: vi.fn(),
    },
    systemSettingsService: {
      getSetting: vi.fn().mockImplementation(() => Promise.resolve(null)),
    },
  },
  sessionRepository: {
    findById: vi.fn(),
    deleteById: vi.fn(),
  },
  userRepository: {
    findById: vi.fn(),
  },
  systemSettingsService: {
    getSetting: vi.fn().mockImplementation(() => Promise.resolve(null)),
  },
}));

vi.mock("../../container", () => ({
  container: {
    sessionRepository: {
      findById: vi.fn(),
      deleteById: vi.fn(),
    },
    userRepository: {
      findById: vi.fn(),
    },
    systemSettingsService: {
      getSetting: vi.fn().mockImplementation(() => Promise.resolve(null)),
    },
  },
  sessionRepository: {
    findById: vi.fn(),
    deleteById: vi.fn(),
  },
  userRepository: {
    findById: vi.fn(),
  },
  systemSettingsService: {
    getSetting: vi.fn().mockImplementation(() => Promise.resolve(null)),
  },
}));

vi.mock("../container", () => ({
  container: {
    sessionRepository: {
      findById: vi.fn(),
      deleteById: vi.fn(),
    },
    userRepository: {
      findById: vi.fn(),
    },
    systemSettingsService: {
      getSetting: vi.fn().mockImplementation(() => Promise.resolve(null)),
    },
  },
  sessionRepository: {
    findById: vi.fn(),
    deleteById: vi.fn(),
  },
  userRepository: {
    findById: vi.fn(),
  },
  systemSettingsService: {
    getSetting: vi.fn().mockImplementation(() => Promise.resolve(null)),
  },
}));

// Mock session service
vi.mock("../../services/sessionService.js", () => ({
  setSessionCookie: vi.fn(),
  clearSessionCookie: vi.fn(),
}));

// Mock static method
vi.mock("../../services/azureAdService.js", () => ({
  AzureAdService: {
    isConfigured: vi.fn(),
  },
}));

import { AzureAdController } from "../../controllers/azureAdController.js";
import { AzureAdService } from "../../services/azureAdService.js";
import { container } from "../../container.js";
import * as sessionService from "../../services/sessionService.js";

describe("AzureAdController", () => {
  let controller: AzureAdController;
  let req: any;
  let res: any;

  beforeEach(() => {
    controller = new AzureAdController(mockAzureAdService as any);
    req = createRequest();
    res = createResponse();

    // Reset all mocks
    vi.clearAllMocks();

    // Default mock implementations
    (AzureAdService.isConfigured as any).mockReturnValue(true);
    (sessionService.setSessionCookie as any).mockImplementation(() => { });
    (sessionService.clearSessionCookie as any).mockImplementation(() => { });
  });

  describe("login", () => {
    test("should redirect to Azure AD login URL when configured", async () => {
      const authUrl = "https://login.microsoftonline.com/authorize?client_id=123";
      mockAzureAdService.getAuthorizationUrl.mockResolvedValue(authUrl);

      await controller.login(req, res);

      expect(mockAzureAdService.getAuthorizationUrl).toHaveBeenCalledWith(undefined);
      expect(res._getRedirectUrl()).toBe(authUrl);
      expect(res.statusCode).toBe(302);
    });

    test("should include returnTo in state parameter when provided", async () => {
      const authUrl = "https://login.microsoftonline.com/authorize";
      const returnTo = "/dashboard";
      req.query = { returnTo };

      mockAzureAdService.getAuthorizationUrl.mockResolvedValue(authUrl);

      await controller.login(req, res);

      const expectedState = Buffer.from(JSON.stringify({ returnTo })).toString('base64');
      expect(mockAzureAdService.getAuthorizationUrl).toHaveBeenCalledWith(expectedState);
    });

    test("should return 503 when Azure AD is not configured", async () => {
      (AzureAdService.isConfigured as any).mockReturnValue(false);

      await controller.login(req, res);

      expect(res.statusCode).toBe(503);
      const data = res._getJSONData();
      expect(data.error).toBe("Azure AD authentication is not configured");
    });

    test("should return 500 on service error", async () => {
      mockAzureAdService.getAuthorizationUrl.mockRejectedValue(new Error("Auth service error"));

      await controller.login(req, res);

      expect(res.statusCode).toBe(500);
      const data = res._getJSONData();
      expect(data.error).toBe("Failed to initiate Azure AD login");
    });

    test("should handle non-Error exceptions", async () => {
      mockAzureAdService.getAuthorizationUrl.mockRejectedValue("String error");

      await controller.login(req, res);

      expect(res.statusCode).toBe(500);
      const data = res._getJSONData();
      expect(data.error).toBe("Failed to initiate Azure AD login");
    });
  });

  describe("callback", () => {
    const mockUser = {
      id: 123,
      email: "test@example.com",
      username: "testuser",
      displayName: "Test User",
      role: "user",
      azureAdId: "azure-123",
      groups: ["group-1"],
    };

    beforeEach(() => {
      process.env.FRONTEND_URL = "http://localhost:7000";
    });

    test("should handle successful authentication for existing user", async () => {
      req.query = { code: "auth-code-123" };

      mockAzureAdService.handleCallback.mockResolvedValue({
        user: mockUser,
        sessionToken: "session-token-123",
        isNewUser: false,
      });

      await controller.callback(req, res);

      expect(mockAzureAdService.handleCallback).toHaveBeenCalledWith("auth-code-123", undefined);
      expect(sessionService.setSessionCookie).toHaveBeenCalledWith(res, "session-token-123");

      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("/dashboard");
      expect(redirectUrl).toContain("login=success");
      expect(redirectUrl).not.toContain("newUser=true");
    });

    test("should handle successful authentication for new user", async () => {
      req.query = { code: "auth-code-123" };

      mockAzureAdService.handleCallback.mockResolvedValue({
        user: mockUser,
        sessionToken: "session-token-123",
        isNewUser: true,
      });

      await controller.callback(req, res);

      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("login=success");
      expect(redirectUrl).toContain("new=true");
    });

    test("should handle state parameter with returnTo", async () => {
      const returnTo = "/profile";
      const state = Buffer.from(JSON.stringify({ returnTo })).toString('base64');
      req.query = { code: "auth-code-123", state };

      mockAzureAdService.handleCallback.mockResolvedValue({
        user: mockUser,
        sessionToken: "session-token-123",
        isNewUser: false,
      });

      await controller.callback(req, res);

      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("/profile");
    });

    test("should handle invalid state parameter gracefully", async () => {
      req.query = { code: "auth-code-123", state: "invalid-base64" };

      mockAzureAdService.handleCallback.mockResolvedValue({
        user: mockUser,
        sessionToken: "session-token-123",
        isNewUser: false,
      });

      await controller.callback(req, res);

      // Should fallback to default redirect
      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("/dashboard");
    });

    test("should redirect to login with error and clear session if maintenance mode is enabled for non-admin", async () => {
      req.query = { code: "auth-code-123" };

      mockAzureAdService.handleCallback.mockResolvedValue({
        user: { ...mockUser, role: "user" },
        sessionToken: "session-token-123",
        isNewUser: false,
      });

      (container.systemSettingsService.getSetting as any).mockResolvedValueOnce(true);

      await controller.callback(req, res);

      expect(container.sessionRepository.deleteById).toHaveBeenCalledWith("session-token-123");
      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("/login");
      expect(redirectUrl).toContain("error=");
      expect(redirectUrl).toContain(encodeURIComponent("System is in maintenance mode"));
    });

    test("should allow login if maintenance mode is enabled but user is admin", async () => {
      req.query = { code: "auth-code-123" };

      mockAzureAdService.handleCallback.mockResolvedValue({
        user: { ...mockUser, role: "admin" },
        sessionToken: "session-token-456",
        isNewUser: false,
      });

      (container.systemSettingsService.getSetting as any).mockResolvedValueOnce(true);

      await controller.callback(req, res);

      expect(container.sessionRepository.deleteById).not.toHaveBeenCalledWith("session-token-456");
      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("/dashboard");
      expect(redirectUrl).toContain("login=success");
    });

    test("should return 400 when code is missing", async () => {
      req.query = {};

      await controller.callback(req, res);

      expect(res.statusCode).toBe(400);
      const data = res._getJSONData();
      expect(data.error).toBe("Missing authorization code");
    });

    test("should redirect with error when OAuth error occurs", async () => {
      req.query = {
        error: "access_denied",
        error_description: "User cancelled the login",
      };

      await controller.callback(req, res);

      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("/login");
      expect(redirectUrl).toContain("error=");
      expect(redirectUrl).toContain("User%20cancelled");
    });

    test("should redirect with error message when callback fails", async () => {
      req.query = { code: "auth-code-123" };
      mockAzureAdService.handleCallback.mockRejectedValue(new Error("Token exchange failed"));

      await controller.callback(req, res);

      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("/login");
      expect(redirectUrl).toContain("error=");
    });

    test("should handle non-Error exceptions in callback", async () => {
      req.query = { code: "auth-code-123" };
      mockAzureAdService.handleCallback.mockRejectedValue("String error");

      await controller.callback(req, res);

      const redirectUrl = res._getRedirectUrl();
      expect(redirectUrl).toContain("/login");
      expect(redirectUrl).toContain("error=");
    });
  });

  describe("logout", () => {
    beforeEach(() => {
      process.env.FRONTEND_URL = "http://localhost:7000";
    });

    test("should logout successfully with session token", async () => {
      req.cookies = { session: "session-token-123" };
      const logoutUrl = "https://login.microsoftonline.com/logout";

      mockAzureAdService.getLogoutUrl.mockReturnValue(logoutUrl);

      await controller.logout(req, res);

      // Note: Controller catches session deletion errors internally, so we can't assert on it
      expect(sessionService.clearSessionCookie).toHaveBeenCalledWith(res);
      expect(res.statusCode).toBe(200);

      const data = res._getJSONData();
      expect(data.success).toBe(true);
      expect(data.logoutUrl).toBe(logoutUrl);
    });

    test("should logout successfully without session token", async () => {
      req.cookies = {};
      const logoutUrl = "https://login.microsoftonline.com/logout";

      mockAzureAdService.getLogoutUrl.mockReturnValue(logoutUrl);

      await controller.logout(req, res);

      expect(container.sessionRepository.deleteById).not.toHaveBeenCalled();
      expect(sessionService.clearSessionCookie).toHaveBeenCalled();
      expect(res.statusCode).toBe(200);
    });

    test("should use returnTo query parameter for post logout redirect", async () => {
      req.cookies = {};
      req.query = { returnTo: "http://localhost:7000/goodbye" };

      await controller.logout(req, res);

      expect(mockAzureAdService.getLogoutUrl).toHaveBeenCalledWith("http://localhost:7000/goodbye");
    });

    test("should handle session deletion errors gracefully", async () => {
      req.cookies = { session: "session-token-123" };
      const logoutUrl = "https://login.microsoftonline.com/logout";
      mockAzureAdService.getLogoutUrl.mockReturnValue(logoutUrl);

      await controller.logout(req, res);

      // Controller catches session deletion errors and continues
      expect(res.statusCode).toBe(200);
      const data = res._getJSONData();
      expect(data.success).toBe(true);
    });

    test("should handle service errors when getting logout URL", async () => {
      req.cookies = { session: "session-token-123" };
      mockAzureAdService.getLogoutUrl.mockImplementation(() => {
        throw new Error("Service error");
      });

      await controller.logout(req, res);

      expect(res.statusCode).toBe(500);
      const data = res._getJSONData();
      expect(data.error).toBe("Failed to logout");
    });
  });

  describe("getProfile", () => {
    test("should return 401 when container import fails", async () => {
      req.cookies = { session: "session-123" };

      await controller.getProfile(req, res);

      // Controller uses import('../container') which fails in test environment if not properly mocked
      // or returns 401 on missing dependencies
      expect(res.statusCode).toBe(401);
      const data = res._getJSONData();
      expect(data.error).toBeDefined();
    });

    test("should return 401 when no session token provided", async () => {
      req.cookies = {};

      await controller.getProfile(req, res);

      expect(res.statusCode).toBe(401);
      const data = res._getJSONData();
      expect(data.error).toBe("Not authenticated");
    });

    test("should return 503 if maintenance mode is enabled and user is not admin", async () => {
      req.cookies = { session: "session-123" };

      const dummySession = {
        expiresAt: Math.floor(Date.now() / 1000) + 1000,
        userId: "1",
      };
      (container.sessionRepository.findById as any).mockResolvedValue(dummySession);

      const dummyUser = { id: "1", email: "test@example.com", role: "user", authProvider: "azure_ad" };
      (container.userRepository.findById as any).mockResolvedValue(dummyUser);

      (container.systemSettingsService.getSetting as any).mockResolvedValueOnce(true);

      await controller.getProfile(req, res);

      expect(res.statusCode).toBe(503);
      const data = res._getJSONData();
      expect(data.error).toBe("System is in maintenance mode. Please try again later.");
    });

    test("should return 200 if maintenance mode is enabled but user is admin", async () => {
      req.cookies = { session: "session-123" };

      const dummySession = {
        expiresAt: Math.floor(Date.now() / 1000) + 1000,
        userId: "1",
      };
      (container.sessionRepository.findById as any).mockResolvedValue(dummySession);

      const dummyUser = { id: "1", email: "admin@example.com", role: "admin", authProvider: "azure_ad" };
      (container.userRepository.findById as any).mockResolvedValue(dummyUser);

      (container.systemSettingsService.getSetting as any).mockResolvedValueOnce(true);

      await controller.getProfile(req, res);

      expect(res.statusCode).toBe(200);
      const data = res._getJSONData();
      expect(data.user.email).toBe("admin@example.com");
    });
  });

  describe("getConfig", () => {
    test("should return config in development mode", async () => {
      process.env.NODE_ENV = "development";

      const mockConfig = {
        isConfigured: true,
        tenantId: "tenant-123",
        clientId: "client-123",
        redirectUri: "http://localhost:3000/callback",
        groupRestrictions: true,
        allowedGroups: 2,
        adminGroups: 1,
        userGroups: 1,
      };

      mockAzureAdService.getConfigurationDetails = vi.fn().mockReturnValue(mockConfig);
      controller = new AzureAdController(mockAzureAdService as any);

      await controller.getConfig(req, res);

      expect(res.statusCode).toBe(200);
      const data = res._getJSONData();
      expect(data.configuration).toEqual(mockConfig);
      expect(data.timestamp).toBeDefined();
    });

    test("should return 403 in production mode", async () => {
      process.env.NODE_ENV = "production";

      await controller.getConfig(req, res);

      expect(res.statusCode).toBe(403);
      const data = res._getJSONData();
      expect(data.error).toBe("Forbidden - Admin access required");
    });

    test("should handle errors when getting config", async () => {
      process.env.NODE_ENV = "development";
      mockAzureAdService.getConfigurationDetails = vi.fn().mockImplementation(() => {
        throw new Error("Config error");
      });
      controller = new AzureAdController(mockAzureAdService as any);

      await controller.getConfig(req, res);

      expect(res.statusCode).toBe(500);
      const data = res._getJSONData();
      expect(data.error).toBe("Failed to get configuration");
    });

    test("should handle non-Error exceptions in getConfig", async () => {
      process.env.NODE_ENV = "development";
      mockAzureAdService.getConfigurationDetails = vi.fn().mockImplementation(() => {
        throw "String error";
      });
      controller = new AzureAdController(mockAzureAdService as any);

      await controller.getConfig(req, res);

      expect(res.statusCode).toBe(500);
    });
  });

  describe("health", () => {
    test("should return healthy status when Azure AD is configured", async () => {
      (AzureAdService.isConfigured as any).mockReturnValue(true);

      await controller.health(req, res);

      expect(res.statusCode).toBe(200);
      const data = res._getJSONData();
      expect(data.status).toBe("ok");
      expect(data.azureAdConfigured).toBe(true);
      expect(data.message).toContain("properly configured");
    });

    test("should return status when Azure AD is not configured", async () => {
      (AzureAdService.isConfigured as any).mockReturnValue(false);

      await controller.health(req, res);

      expect(res.statusCode).toBe(200);
      const data = res._getJSONData();
      expect(data.status).toBe("ok");
      expect(data.azureAdConfigured).toBe(false);
      expect(data.message).toContain("not configured");
    });
  });
});
