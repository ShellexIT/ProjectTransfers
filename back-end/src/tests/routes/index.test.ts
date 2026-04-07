import request from "supertest";
import express, { Request, Response, NextFunction } from "express";
import { describe, expect, test, vi } from "vitest";

vi.mock("../../routes/authRoutes.js", () => {
  const express = require("express");
  const dummyRouter = express.Router();
  dummyRouter.get("/test", (req: Request, res: Response) => {
    res.send("auth works");
  });
  return { default: dummyRouter };
});

vi.mock("../../routes/azureAdRoutes.js", () => {
  const express = require("express");
  const azureRouter = express.Router();
  azureRouter.get("/health", (req: Request, res: Response) => {
    res.json({ status: "ok", azureAdConfigured: false });
  });
  azureRouter.get("/login", (req: Request, res: Response) => {
    res.redirect("https://login.microsoftonline.com");
  });
  return { default: azureRouter };
});

// mock documentRoutes
vi.mock("../../routes/documentRoutes.js", () => {
  const express = require("express");
  const documentRouter = express.Router();

  documentRouter.get("/test", (req: Request, res: Response) => {
    res.send("documents work");
  });

  return { default: documentRouter };
});

// mock authMiddleware
vi.mock("../../middlewares/authMiddleware.js", () => {
  return {
    authMiddleware: (req: Request, res: Response, next: NextFunction) => {
      // Pass through authentication for testing
      next();
    },
  };
});

// mock dataFetchingProxy
vi.mock("../../middlewares/dataFetchingMiddleware.js", () => {
  return {
    dataFetchingProxy: (req: Request, res: Response, next: NextFunction) => {
      // Simulate successful proxy
      res.status(200).json({ proxied: true, service: "data-fetching" });
    },
  };
});

// mock documentCreationProxy
vi.mock("../../middlewares/documentCreationMiddleware.js", () => {
  return {
    documentCreationProxy: (
      req: Request,
      res: Response,
      next: NextFunction
    ) => {
      // Simulate successful proxy
      res.status(200).json({ proxied: true, service: "document-creation" });
    },
    checkDocumentLimit: (
      req: Request,
      res: Response,
      next: NextFunction
    ) => {
      next();
    },
  };
});

// Import router AFTER mocks
import router from "../../routes/index.js";

const createApp = () => {
  const app = express();
  app.use(express.json());

  app.use("/", router);

  app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    res.status(500).send(err.message);
  });

  return app;
};

describe("Main Router", () => {
  const app = createApp();

  test("should mount authRoutes under /auth", async () => {
    const response = await request(app).get("/auth/test");
    expect(response.status).toBe(200);
    expect(response.text).toBe("auth works");
  });

  test("should mount azureAdRoutes under /auth/azure", async () => {
    const response = await request(app).get("/auth/azure/health");
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("status", "ok");
    expect(response.body).toHaveProperty("azureAdConfigured");
  });

  test("should handle Azure AD login route", async () => {
    const response = await request(app).get("/auth/azure/login");
    expect(response.status).toBe(302);
  });

  test("should mount documentRoutes under /documents", async () => {
    const response = await request(app).get("/documents/test");
    expect(response.status).toBe(200);
    expect(response.text).toBe("documents work");
  });

  test("should respond to /health", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.text).toBe("OK");
  });

  test("should handle error in /error-test endpoint", async () => {
    const response = await request(app).get("/error-test");
    expect(response.status).toBe(500);
    expect(response.text).toBe("Test error from route");
  });

  test("should forward /data-fetching requests through authMiddleware and proxy", async () => {
    const response = await request(app).get("/data-fetching/example");

    // Verify the request went through successfully
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ proxied: true, service: "data-fetching" });
  });

  test("should forward /document-creation requests through authMiddleware and proxy", async () => {
    const response = await request(app).get("/document-creation/example");

    // Verify the request went through successfully
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ proxied: true, service: "document-creation" });
  });
});