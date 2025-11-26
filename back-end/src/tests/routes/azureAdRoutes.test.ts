import request from "supertest";
import express, { Request, Response } from "express";
import { describe, expect, test, beforeAll, vi } from "vitest";

// Mock the Azure AD controller
const mockAzureAdController = {
  login: vi.fn(async (req: Request, res: Response): Promise<void> => {
    res.status(302).redirect("https://login.microsoftonline.com/authorize");
  }),
  callback: vi.fn(async (req: Request, res: Response): Promise<void> => {
    res.status(302).redirect("http://localhost:7000/dashboard?login=success");
  }),
  logout: vi.fn(async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({ success: true, message: "Logged out successfully" });
  }),
  getProfile: vi.fn(async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({ user: { email: "test@example.com" } });
  }),
  health: vi.fn(async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({ status: "ok", azureAdConfigured: true });
  }),
  getConfig: vi.fn(async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({ configuration: {} });
  }),
};

// Mock the container
vi.mock("../../container.js", () => ({
  container: {
    azureAdController: mockAzureAdController,
  },
}));

let app: express.Application;

beforeAll(async () => {
  // Import routes after mocking
  const { default: router } = await import("../../routes/azureAdRoutes.js");

  app = express();
  app.use(express.json());
  app.use("/", router);
});

describe("Azure AD Routes", () => {
  describe("GET /login", () => {
    test("should call login controller and redirect", async () => {
      const response = await request(app).get("/login");

      expect(response.status).toBe(302);
      expect(mockAzureAdController.login).toHaveBeenCalled();
    });

    test("should pass returnTo query parameter", async () => {
      await request(app).get("/login?returnTo=/dashboard");

      expect(mockAzureAdController.login).toHaveBeenCalled();
      const callArgs = mockAzureAdController.login.mock.calls[mockAzureAdController.login.mock.calls.length - 1];
      expect(callArgs[0].query.returnTo).toBe("/dashboard");
    });
  });

  describe("GET /callback", () => {
    test("should call callback controller with authorization code", async () => {
      const response = await request(app).get("/callback?code=auth-code-123");

      expect(response.status).toBe(302);
      expect(mockAzureAdController.callback).toHaveBeenCalled();
    });

    test("should pass state parameter to callback controller", async () => {
      await request(app).get("/callback?code=auth-code-123&state=state-abc");

      expect(mockAzureAdController.callback).toHaveBeenCalled();
      const callArgs = mockAzureAdController.callback.mock.calls[mockAzureAdController.callback.mock.calls.length - 1];
      expect(callArgs[0].query.code).toBe("auth-code-123");
      expect(callArgs[0].query.state).toBe("state-abc");
    });

    test("should handle OAuth error parameters", async () => {
      await request(app).get("/callback?error=access_denied&error_description=User+cancelled");

      expect(mockAzureAdController.callback).toHaveBeenCalled();
      const callArgs = mockAzureAdController.callback.mock.calls[mockAzureAdController.callback.mock.calls.length - 1];
      expect(callArgs[0].query.error).toBe("access_denied");
    });
  });

  describe("POST /logout", () => {
    test("should call logout controller", async () => {
      const response = await request(app).post("/logout");

      expect(response.status).toBe(200);
      expect(mockAzureAdController.logout).toHaveBeenCalled();
      const data = response.body;
      expect(data.success).toBe(true);
    });

    test("should pass returnTo query parameter", async () => {
      await request(app).post("/logout?returnTo=http://localhost:7000/goodbye");

      expect(mockAzureAdController.logout).toHaveBeenCalled();
      const callArgs = mockAzureAdController.logout.mock.calls[mockAzureAdController.logout.mock.calls.length - 1];
      expect(callArgs[0].query.returnTo).toBe("http://localhost:7000/goodbye");
    });
  });

  describe("GET /me", () => {
    test("should call getProfile controller", async () => {
      const response = await request(app).get("/me");

      expect(response.status).toBe(200);
      expect(mockAzureAdController.getProfile).toHaveBeenCalled();
      expect(response.body.user).toBeDefined();
    });

    test("should pass cookies to getProfile controller", async () => {
      await request(app)
        .get("/me")
        .set("Cookie", ["session=session-token-123"]);

      expect(mockAzureAdController.getProfile).toHaveBeenCalled();
    });
  });

  describe("GET /health", () => {
    test("should call health controller", async () => {
      const response = await request(app).get("/health");

      expect(response.status).toBe(200);
      expect(mockAzureAdController.health).toHaveBeenCalled();
      const data = response.body;
      expect(data.status).toBe("ok");
    });
  });
});
