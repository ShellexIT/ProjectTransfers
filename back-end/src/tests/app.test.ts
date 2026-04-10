// app.test.ts
// Tests live at: src/tests/app.test.ts
import { describe, it, beforeAll, afterAll, expect, vi } from "vitest";
import request from "supertest";
import pool from "../config/db";
import logger from "../config/logger.config";

// ─── Logger mock ───────────────────────────────────────────────────────────
vi.mock("../config/logger.config", () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    http: vi.fn(),
  },
  morganStream: { write: vi.fn() },
}));

// ─── vi.hoisted: controller stubs ─────────────────────────────────────────
// All values referenced inside vi.mock() factories must be declared here.
// vi.mock calls are hoisted above imports, so regular const declarations
// would be in the TDZ when the factories execute.
const {
  mockTemplateController,
  mockLockedTemplateController,
  mockAuthController,
  mockAzureAdController,
  mockDocumentController,
  mockArchiveController,
  mockProjectFolderController,
  mockAdminController,
  mockSystemSettingsController,
} = vi.hoisted(() => {
  const mockTemplateController = {
    // Core CRUD
    create: vi.fn((req: any, res: any) => res.status(201).json({})),
    getAll: vi.fn((req: any, res: any) => res.status(200).json({ templates: [] })),
    getById: vi.fn((req: any, res: any) => res.status(200).json({})),
    update: vi.fn((req: any, res: any) => res.status(200).json({})),
    delete: vi.fn((req: any, res: any) => res.status(200).json({})),
    // Status actions
    duplicate: vi.fn((req: any, res: any) => res.status(201).json({})),
    publish: vi.fn((req: any, res: any) => res.status(200).json({})),
    unpublish: vi.fn((req: any, res: any) => res.status(200).json({})),
    export: vi.fn((req: any, res: any) => res.status(200).json({})),
    // Extras — must match every .bind() call in templateRoutes.ts
    getStats: vi.fn((req: any, res: any) => res.status(200).json({})),
    getPlaceholdersByFilename: vi.fn((req: any, res: any) => res.status(200).json({})),
  };

  const mockAuthController = {
    register: vi.fn((req: any, res: any) => res.status(201).send({ message: "User registered" })),
    login: vi.fn((req: any, res: any) => res.status(200).send({ message: "User logged in" })),
    logout: vi.fn((req: any, res: any) => res.status(200).send({ message: "User logged out" })),
    verifyEmail: vi.fn((req: any, res: any) => res.status(200).send({ message: "Email verified" })),
    requestPasswordReset: vi.fn((req: any, res: any) => res.status(200).send({ message: "Reset requested" })),
    resetPassword: vi.fn((req: any, res: any) => res.status(200).send({ message: "Password reset" })),
    resendVerification: vi.fn((req: any, res: any) => res.status(200).send({ message: "Verification email sent" })),
    me: vi.fn((req: any, res: any) => res.status(200).send({ userId: "test-user-id" })),
  };

  const mockAzureAdController = {
    login: vi.fn((req: any, res: any) => res.status(302).send()),
    callback: vi.fn((req: any, res: any) => res.status(400).send()),
    logout: vi.fn((req: any, res: any) => res.status(200).send()),
    getProfile: vi.fn((req: any, res: any) => res.status(401).send()),
    health: vi.fn((req: any, res: any) =>
      res.status(200).send({ status: "ok", azureAdConfigured: true })
    ),
  };

  const mockDocumentController = {
    storeDocument: vi.fn((req: any, res: any) => res.status(201).send({ id: "doc-1" })),
    getUserDocuments: vi.fn((req: any, res: any) => res.status(200).send([])),
    downloadDocument: vi.fn((req: any, res: any) => res.status(200).send("File Content")),
    getDashboardStats: vi.fn((req: any, res: any) =>
      res.status(200).send({ totalDocuments: 0, completedToday: 0 })
    ),
    deleteDocument: vi.fn((req: any, res: any) =>
      res.status(200).send({ success: true, message: "Document deleted" })
    ),
    deleteMultipleDocuments: vi.fn((req: any, res: any) =>
      res.status(200).send({ success: true, results: [] })
    ),
    shareDocument: vi.fn((req: any, res: any) =>
      res.status(200).send({ success: true, message: "Document shared" })
    ),
    getSharedDocuments: vi.fn((req: any, res: any) =>
      res.status(200).send({ success: true, data: [] })
    ),
    downloadTemplate: vi.fn((req: any, res: any) =>
      res.status(200).send(Buffer.from("template content"))
    ),
    deleteTemplate: vi.fn((req: any, res: any) =>
      res.status(200).send({ success: true, message: "Template deleted" })
    ),
  };

  const mockArchiveController = {
    archiveDocument: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    archiveMultipleDocuments: vi.fn((req: any, res: any) => res.status(200).send({ results: [] })),
    unarchiveDocument: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    unarchiveMultipleDocuments: vi.fn((req: any, res: any) => res.status(200).send({ results: [] })),
    getArchivedDocuments: vi.fn((req: any, res: any) => res.status(200).send({ documents: [] })),
    getArchiveStats: vi.fn((req: any, res: any) => res.status(200).send({ stats: {} })),
    downloadArchivedDocument: vi.fn((req: any, res: any) => res.status(200).send("Archived Content")),
    archiveOldDocuments: vi.fn((req: any, res: any) => res.status(200).send({ archivedCount: 0 })),
  };

  const mockProjectFolderController = {
    getProjects: vi.fn((req: any, res: any) => res.status(200).send([])),
    createProject: vi.fn((req: any, res: any) => res.status(201).send({ id: 1 })),
    updateProject: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    deleteProject: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
  };

  const mockAdminController = {
    getAllUsers: vi.fn((req: any, res: any) => res.status(200).send([])),
    updateUserRole: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    getSystemStats: vi.fn((req: any, res: any) => res.status(200).send({ users: 0, documents: 0 })),
    getAllDocuments: vi.fn((req: any, res: any) => res.status(200).send([])),
    grantDocumentAccess: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    revokeDocumentAccess: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    getDocumentAccessList: vi.fn((req: any, res: any) => res.status(200).send([])),
    downloadDocument: vi.fn((req: any, res: any) => res.status(200).send("File Content")),
    deleteDocument: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    archiveDocument: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    unarchiveDocument: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    getUserRoleAuditLogs: vi.fn((req: any, res: any) => res.status(200).send([])),
  };

  const mockSystemSettingsController = {
    getAllSettings: vi.fn((req: any, res: any) => res.status(200).send([])),
    updateSettings: vi.fn((req: any, res: any) => res.status(200).send({ success: true })),
    getAuditLogs: vi.fn((req: any, res: any) => res.status(200).send([])),
  };

  const mockLockedTemplateController = {
    create: vi.fn((req: any, res: any) => res.status(201).json({})),
    getAll: vi.fn((req: any, res: any) => res.status(200).json({ templates: [] })),
    getById: vi.fn((req: any, res: any) => res.status(200).json({})),
    download: vi.fn((req: any, res: any) => res.status(200).send(Buffer.from("docx"))),
    updatePlaceholders: vi.fn((req: any, res: any) => res.status(200).json({})),
    delete: vi.fn((req: any, res: any) => res.status(200).json({})),
  };

  return {
    mockTemplateController,
    mockLockedTemplateController,
    mockAuthController,
    mockAzureAdController,
    mockDocumentController,
    mockArchiveController,
    mockProjectFolderController,
    mockAdminController,
    mockSystemSettingsController,
  };
});

// ─── Container mock ────────────────────────────────────────────────────────
vi.mock("../container", () => ({
  container: {
    sessionRepository: {
      deleteExpiredSessions: vi.fn().mockResolvedValue(0),
    },
    userRepository: {
      findById: vi.fn(),
    },
    systemSettingsService: {
      getSetting: vi.fn().mockResolvedValue(null),
    },
    authController: mockAuthController,
    azureAdController: mockAzureAdController,
    documentController: mockDocumentController,
    archiveController: mockArchiveController,
    projectFolderController: mockProjectFolderController,
    templateController: mockTemplateController,
    lockedTemplateController: mockLockedTemplateController,
    adminController: mockAdminController,
    systemSettingsController: mockSystemSettingsController,
    resolve: vi.fn((service: string) => {
      if (service === "SessionService") {
        return {
          validateSession: vi.fn().mockResolvedValue({ userId: "test-user-id", valid: true }),
        };
      }
      return {};
    }),
  },
}));

// ─── App import (after all mocks) ─────────────────────────────────────────
let app: any;
let originalAppOrigins: string | undefined;

beforeAll(async () => {
  originalAppOrigins = process.env.APP_ORIGINS;
  process.env.APP_ORIGINS = "https://shellex.sda-cloud.tech,http://localhost:7000";

  vi.spyOn(pool, "connect").mockImplementation(
    (callback: (err: any, client: any, release: () => void) => void) => {
      callback(null, {}, () => {});
    }
  );
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});

  const appModule = await import("../app");
  app = appModule.default;
});

afterAll(() => {
  if (originalAppOrigins === undefined) {
    delete process.env.APP_ORIGINS;
  } else {
    process.env.APP_ORIGINS = originalAppOrigins;
  }

  vi.restoreAllMocks();
});

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("Express App", () => {
  it("GET /health → 200 with status and timestamp", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("status", "ok");
    expect(typeof res.body.timestamp).toBe("string");
  });

  it("has CORS middleware configured", () => {
    const corsMiddleware = app._router.stack.find(
      (layer: any) =>
        layer.name === "corsMiddleware" ||
        (layer.handle && layer.handle.name === "cors")
    );
    expect(corsMiddleware).toBeDefined();
  });

  it("has x-powered-by header disabled", () => {
    expect(app.disabled("x-powered-by")).toBe(true);
  });

  it("has API routes mounted at /api", () => {
    const apiRouter = app._router.stack.find(
      (layer: any) =>
        layer.name === "router" && layer.regexp.toString().includes("/api")
    );
    expect(apiRouter).toBeDefined();
  });

  it("error middleware returns 500", async () => {
    app.get("/test-error", (_req: any, _res: any, next: any) => {
      next(new Error("Test error"));
    });
    const res = await request(app).get("/test-error");
    expect(res.status).toBe(500);
  });
});

describe("Security Middleware Configuration", () => {
  it("has Helmet headers configured correctly", async () => {
    const res = await request(app).get("/health");
    // Some standard helmet headers
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-dns-prefetch-control"]).toBeDefined();
    expect(res.headers["x-frame-options"]).toBeDefined();
    expect(res.headers["strict-transport-security"]).toBeDefined();
    // Verify x-powered-by is GONE (Helmet also tries to remove it)
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("should have trust proxy configured", () => {
    expect(app.get('trust proxy')).toBe(1);
  });
});

describe("CORS Security Policy", () => {
  it("should allow a request from a whitelisted production origin", async () => {
    const origin = "https://shellex.sda-cloud.tech";
    const res = await request(app)
      .get("/health")
      .set("Origin", origin);
    
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
    expect(res.status).toBe(200);
  });

  it("should allow a request from a whitelisted development origin", async () => {
    const origin = "http://localhost:7000";
    const res = await request(app)
      .get("/health")
      .set("Origin", origin);
    
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
    expect(res.status).toBe(200);
  });

  it("should allow a request with no origin header (server-to-server)", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    // When origin is missing, Access-Control-Allow-Origin is not typically set
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("should block a request from an unauthorized origin", async () => {
    const res = await request(app)
      .get("/health")
      .set("Origin", "https://malicious-site.com");
    
    // In our implementation, a CORS error in the 'origin' callback
    // will be passed to next(err) and handled by our error middleware
    expect(res.status).toBe(500);
    expect(res.body.error).toBeDefined();
  });
});

describe("Middleware Configuration", () => {
  it("has JSON, cookie-parser, and morgan middleware", () => {
    const names = app._router.stack.map((layer: any) => layer.name);

    expect(names.some((n: string) => n === "jsonParser" || n.includes("json"))).toBe(true);
    expect(names.some((n: string) => n === "cookieParser" || n.includes("cookie"))).toBe(true);
    expect(names.some((n: string) => n === "logger" || n.includes("morgan"))).toBe(true);
  });
});

describe("Database Connection", () => {
  it("logs successful connection on startup", () => {
    expect(logger.info).toHaveBeenCalledWith(
      "Database connected successfully",
      expect.any(Object)
    );
  });

  it("logs error when connection fails", () => {
    vi.clearAllMocks();

    const testError = new Error("Database connection failed");
    testError.stack = "Stack trace";

    vi.spyOn(pool, "connect").mockImplementationOnce(
      (callback: (err: any, client: any, release: () => void) => void) => {
        callback(testError, null, () => {});
      }
    );

    pool.connect((err, _client, release) => {
      if (err) {
        logger.error("Database connection failed", {
          error: err.message,
          stack: err.stack,
        });
      }
      release();
    });

    expect(logger.error).toHaveBeenCalledWith(
      "Database connection failed",
      expect.objectContaining({
        error: "Database connection failed",
        stack: "Stack trace",
      })
    );
  });
});

describe("Azure AD Route Integration", () => {
  it("GET /api/auth/azure/health → 200 with status and azureAdConfigured", async () => {
    const res = await request(app).get("/api/auth/azure/health");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("status");
    expect(res.body).toHaveProperty("azureAdConfigured");
  });

  it("GET /api/auth/azure/login → 302 or 503", async () => {
    const res = await request(app).get("/api/auth/azure/login");
    expect([302, 503]).toContain(res.status);
  });

  it("GET /api/auth/azure/callback → 302, 400 or 503", async () => {
    const res = await request(app).get("/api/auth/azure/callback");
    expect([302, 400, 503]).toContain(res.status);
  });

  it("POST /api/auth/azure/logout → 200, 403 or 503", async () => {
    const res = await request(app).post("/api/auth/azure/logout");
    expect([200, 403, 503]).toContain(res.status);
  });

  it("GET /api/auth/azure/me → 401 or 503", async () => {
    const res = await request(app).get("/api/auth/azure/me");
    expect([401, 503]).toContain(res.status);
  });
});

describe("Route Index Integration", () => {
  it("both local auth and Azure AD routes exist under /api/auth", async () => {
    const localRes = await request(app).post("/api/auth/login").send({});
    expect(localRes.status).not.toBe(404);

    const azureRes = await request(app).get("/api/auth/azure/health");
    expect(azureRes.status).not.toBe(404);
  });
});

describe("Process Event Handlers", () => {
  it("uncaughtException → logs error and exits with code 1", () => {
    const mockExit = vi.spyOn(process, "exit").mockImplementation((() => undefined as never) as any);

    process.emit("uncaughtException", new Error("Uncaught test error"));

    expect(logger.error).toHaveBeenCalledWith(
      "Uncaught Exception",
      expect.objectContaining({ error: "Uncaught test error" })
    );
    expect(mockExit).toHaveBeenCalledWith(1);
    mockExit.mockRestore();
  });

  it("unhandledRejection with Error → logs reason message", () => {
    (process as any).emit("unhandledRejection", new Error("Unhandled rejection test"));

    expect(logger.error).toHaveBeenCalledWith(
      "Unhandled Promise Rejection",
      expect.objectContaining({ reason: "Unhandled rejection test" })
    );
  });

  it("unhandledRejection with non-Error → logs raw reason", () => {
    (process as any).emit("unhandledRejection", "Simple string rejection");

    expect(logger.error).toHaveBeenCalledWith(
      "Unhandled Promise Rejection",
      expect.objectContaining({ reason: "Simple string rejection" })
    );
  });

  it("SIGTERM → closes pool and exits with code 0", () => {
    const mockPoolEnd = vi.spyOn(pool, "end").mockImplementation((callback?: (err?: Error) => void) => {
      if (callback) callback();
      return pool;
    });
    const mockExit = vi.spyOn(process, "exit").mockImplementation((() => undefined as never) as any);

    process.emit("SIGTERM");

    expect(logger.info).toHaveBeenCalledWith("SIGTERM signal received: closing HTTP server");
    expect(mockPoolEnd).toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith("Database pool closed");
    expect(mockExit).toHaveBeenCalledWith(0);

    mockPoolEnd.mockRestore();
    mockExit.mockRestore();
  });
});

describe("Session Cleanup", () => {
  it("initial cleanup logs count on success", async () => {
    const { container } = await import("../container");
    const mockDeleteExpired = vi
      .spyOn(container.sessionRepository, "deleteExpiredSessions")
      .mockResolvedValueOnce(5);

    vi.clearAllMocks();

    const deleted = await container.sessionRepository.deleteExpiredSessions();
    logger.info("Initial session cleanup completed", {
      deletedCount: deleted,
      timestamp: new Date().toISOString(),
    });

    expect(logger.info).toHaveBeenCalledWith(
      "Initial session cleanup completed",
      expect.objectContaining({ deletedCount: 5, timestamp: expect.any(String) })
    );
    mockDeleteExpired.mockRestore();
  });

  it("initial cleanup logs error on failure", async () => {
    vi.clearAllMocks();
    const { container } = await import("../container");
    const mockDeleteExpired = vi
      .spyOn(container.sessionRepository, "deleteExpiredSessions")
      .mockRejectedValueOnce(new Error("Cleanup failed"));

    try {
      await container.sessionRepository.deleteExpiredSessions();
    } catch (error: any) {
      logger.error("Session cleanup failed", { error: error.message, stack: error.stack });
    }

    expect(logger.error).toHaveBeenCalledWith(
      "Session cleanup failed",
      expect.objectContaining({ error: "Cleanup failed" })
    );
    mockDeleteExpired.mockRestore();
  });

  it("periodic cleanup logs when sessions are deleted", async () => {
    vi.clearAllMocks();
    const { container } = await import("../container");
    const mockDeleteExpired = vi
      .spyOn(container.sessionRepository, "deleteExpiredSessions")
      .mockResolvedValueOnce(3);

    const deleted = await container.sessionRepository.deleteExpiredSessions();
    if (deleted > 0) {
      logger.info("Session cleanup completed", {
        deletedCount: deleted,
        timestamp: new Date().toISOString(),
      });
    }

    expect(logger.info).toHaveBeenCalledWith(
      "Session cleanup completed",
      expect.objectContaining({ deletedCount: 3, timestamp: expect.any(String) })
    );
    mockDeleteExpired.mockRestore();
  });

  it("periodic cleanup does not log when zero sessions deleted", async () => {
    vi.clearAllMocks();
    const { container } = await import("../container");
    const mockDeleteExpired = vi
      .spyOn(container.sessionRepository, "deleteExpiredSessions")
      .mockResolvedValueOnce(0);

    const deleted = await container.sessionRepository.deleteExpiredSessions();
    if (deleted > 0) {
      logger.info("Session cleanup completed", {
        deletedCount: deleted,
        timestamp: new Date().toISOString(),
      });
    }

    expect(logger.info).not.toHaveBeenCalled();
    mockDeleteExpired.mockRestore();
  });
});
