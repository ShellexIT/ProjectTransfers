import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sessionCookieMiddleware } from "../../middlewares/sessionMiddleware.js";

describe("sessionCookieMiddleware - Document Service Integration", () => {
  let req: Partial<Record<string, any>>;
  let res: Partial<Record<string, any>>;
  let next: ReturnType<typeof vi.fn>;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    req = {
      path: "/api/documents",
      method: "POST",
      cookies: {},
      headers: {},
    };

    res = {
      cookie: vi.fn(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    next = vi.fn();
    process.env.NODE_ENV = "development";
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  describe("Internal Service Authentication", () => {
    it("should allow requests from document-creation-service without origin header", () => {
      req.method = "POST";
      req.headers = {
        host: "sda-document-creation:8000",
      };
      // No origin header (backend-to-backend communication)

      sessionCookieMiddleware(req as any, res as any, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should allow requests with document-creation-service origin", () => {
      req.method = "POST";
      req.headers = {
        origin: "http://document-creation-service:8000",
        host: "sda-back-end:7000",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should allow internal service requests in development", () => {
      req.method = "POST";
      req.headers = {
        origin: "http://localhost:8000",
        host: "localhost:7000",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(next).toHaveBeenCalled();
    });
  });

  describe("Document Upload CORS", () => {
    it("should allow document upload from allowed frontend origin", () => {
      req.method = "POST";
      req.path = "/api/documents/store";
      req.headers = {
        origin: "http://localhost:5173",
        host: "localhost:7000",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should allow document upload from Docker frontend", () => {
      req.method = "POST";
      req.path = "/api/documents/store";
      req.headers = {
        origin: "http://sda-front-end:7001",
        host: "sda-back-end:7000",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(next).toHaveBeenCalled();
    });

    it("should reject document upload from unauthorized origin", () => {
      req.method = "POST";
      req.path = "/api/documents/store";
      req.headers = {
        origin: "http://malicious-site.com",
        host: "localhost:7000",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: "Forbidden: CORS policy violation",
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("Document Download Requests", () => {
    it("should set session cookie for GET document list request", () => {
      req.method = "GET";
      req.path = "/api/documents/list";
      req.cookies = { session: "valid-session-token" };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(res.cookie).toHaveBeenCalledWith("session", "valid-session-token", {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: false,
        maxAge: 60 * 60 * 24 * 30 * 1000,
      });
      expect(next).toHaveBeenCalled();
    });

    it("should set session cookie for GET document download request", () => {
      req.method = "GET";
      req.path = "/api/documents/download/1";
      req.cookies = { session: "valid-session-token" };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(res.cookie).toHaveBeenCalledWith("session", "valid-session-token", {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: false,
        maxAge: 60 * 60 * 24 * 30 * 1000,
      });
      expect(next).toHaveBeenCalled();
    });
  });

  describe("Production Environment - Document Service", () => {
    beforeEach(() => {
      process.env.NODE_ENV = "production";
    });

    it("should enforce host matching in production for document uploads", () => {
      req.method = "POST";
      req.path = "/api/documents/store";
      req.headers = {
        origin: "https://shellex.sda-cloud.tech",
        host: "shellex.sda-cloud.tech",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(next).toHaveBeenCalled();
    });

    it("should reject host mismatch in production for document uploads", () => {
      req.method = "POST";
      req.path = "/api/documents/store";
      req.headers = {
        origin: "https://shellex.sda-cloud.tech",
        host: "different-host.com",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: "Forbidden: Host mismatch",
      });
      expect(next).not.toHaveBeenCalled();
    });

    it("should set secure flag for cookies in production", () => {
      req.method = "GET";
      req.path = "/api/documents/list";
      req.cookies = { session: "production-session-token" };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(res.cookie).toHaveBeenCalledWith(
        "session",
        "production-session-token",
        {
          httpOnly: true,
          path: "/",
          sameSite: "lax",
          secure: true, // Should be true in production
          maxAge: 60 * 60 * 24 * 30 * 1000,
        }
      );
    });
  });

  describe("Custom Development Setup (Alvaro's setup)", () => {
    it("should allow custom IP address origin in development", () => {
      req.method = "POST";
      req.path = "/api/documents/store";
      req.headers = {
        origin: "http://192.168.2.48:7001",
        host: "192.168.2.48:7000",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe("Edge Cases", () => {
    it("should handle missing origin header for internal services", () => {
      req.method = "POST";
      req.path = "/api/documents/store";
      req.headers = {
        host: "sda-back-end:7000",
        // No origin header
      };

      sessionCookieMiddleware(req as any, res as any, next);

      expect(next).toHaveBeenCalled();
    });

    it("should handle OPTIONS preflight request", () => {
      req.method = "OPTIONS";
      req.path = "/api/documents/store";
      req.headers = {
        origin: "http://localhost:5173",
        host: "localhost:7000",
      };

      sessionCookieMiddleware(req as any, res as any, next);

      // OPTIONS requests should be treated as non-GET requests
      expect(next).toHaveBeenCalled();
    });

    it("should not set cookie for GET request without session", () => {
      req.method = "GET";
      req.path = "/api/documents/list";
      req.cookies = {}; // No session cookie

      sessionCookieMiddleware(req as any, res as any, next);

      expect(res.cookie).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalled();
    });
  });
});
