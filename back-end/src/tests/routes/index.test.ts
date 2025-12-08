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

vi.mock("../../middlewares/authMiddleware.js", () => {
  return {
    authMiddleware: (req: Request, res: Response, next: NextFunction) => {
      // Pass through authentication for testing
      next();
    },
  };
});
vi.mock("../../middlewares/dataFetchingMiddleware.js", () => {
  return {
    dataFetchingProxy: (req: Request, res: Response, next: NextFunction) => {
      next();
    },
  };
});

vi.mock("../../middlewares/documentCreationMiddleware.js", () => {
  return {
    documentCreationProxy: (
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

  // test /health route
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

  test("logs and forwards /data-fetching requests with authMiddleware", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const response = await request(app).get("/data-fetching/example");

    expect(logSpy).toHaveBeenCalledWith(
      "Proxying request to data-fetching service: GET /data-fetching/example"
    );

    logSpy.mockRestore();
  });

  test("logs and forwards /document-creation requests with authMiddleware", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const response = await request(app).get("/document-creation/example");

    // Verify the middleware chain executed (authMiddleware -> documentCreationProxy)
    expect(logSpy).toHaveBeenCalledWith(
      "Proxying request to document-creation service: GET /document-creation/example"
    );

    logSpy.mockRestore();
  });
});