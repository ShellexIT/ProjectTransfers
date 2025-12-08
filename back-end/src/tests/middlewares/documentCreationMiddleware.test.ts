import { describe, it, expect, vi, beforeEach } from "vitest";

const proxyState = vi.hoisted(() => ({
  capturedConfig: null as any,
}));

vi.mock("http-proxy-middleware", () => {
  return {
    createProxyMiddleware: (config: any) => {
      proxyState.capturedConfig = config;
      return (_req: any, _res: any, next: any) => next();
    },
  };
});

import { documentCreationProxy } from "../../middlewares/documentCreationMiddleware";

describe("documentCreationProxy middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is defined and exported", () => {
    expect(documentCreationProxy).toBeDefined();
    expect(typeof documentCreationProxy).toBe("function");
  });

  it("uses the correct target URL", () => {
    expect(proxyState.capturedConfig.target).toBe(
      "http://sda-document-creation:6000",
    );
  });

  it("configures changeOrigin as true", () => {
    expect(proxyState.capturedConfig.changeOrigin).toBe(true);
  });

  it("configures pathRewrite to remove /document-creation prefix", () => {
    expect(proxyState.capturedConfig.pathRewrite).toEqual({
      "^/document-creation": "",
    });
  });

  it("has all required configuration properties", () => {
    expect(proxyState.capturedConfig).toHaveProperty("target");
    expect(proxyState.capturedConfig).toHaveProperty("changeOrigin");
    expect(proxyState.capturedConfig).toHaveProperty("pathRewrite");
    expect(proxyState.capturedConfig).toHaveProperty("onProxyReq");
    expect(proxyState.capturedConfig).toHaveProperty("onError");
  });

  describe("onProxyReq callback", () => {
    it("logs forwarding request with method and URL", () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

      const req = { method: "POST", originalUrl: "/document-creation/generate" };
      const proxyReq = {};
      const res = {};

      proxyState.capturedConfig.onProxyReq(proxyReq, req, res);

      expect(logSpy).toHaveBeenCalledWith(
        "Forwarding request to Document Creation Service: POST /document-creation/generate",
      );

      logSpy.mockRestore();
    });

    it("logs GET requests", () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

      const req = { method: "GET", originalUrl: "/document-creation/templates" };
      const proxyReq = {};
      const res = {};

      proxyState.capturedConfig.onProxyReq(proxyReq, req, res);

      expect(logSpy).toHaveBeenCalledWith(
        "Forwarding request to Document Creation Service: GET /document-creation/templates",
      );

      logSpy.mockRestore();
    });

    it("logs requests with different URLs", () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

      const req = { method: "DELETE", originalUrl: "/document-creation/foo/bar" };
      const proxyReq = {};
      const res = {};

      proxyState.capturedConfig.onProxyReq(proxyReq, req, res);

      expect(logSpy).toHaveBeenCalledWith(
        "Forwarding request to Document Creation Service: DELETE /document-creation/foo/bar",
      );

      logSpy.mockRestore();
    });
  });

  describe("onError callback", () => {
    it("logs error and sends 500 status with error message", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const err = new Error("Connection timeout");
      const req = { method: "POST", originalUrl: "/document-creation/create" };

      const statusMock = vi.fn().mockReturnThis();
      const sendMock = vi.fn();
      const res = {
        status: statusMock,
        send: sendMock,
      };

      proxyState.capturedConfig.onError(err, req, res);

      expect(errorSpy).toHaveBeenCalledWith(
        "Error proxying to Document Creation Service: Connection timeout",
      );
      expect(statusMock).toHaveBeenCalledWith(500);
      expect(sendMock).toHaveBeenCalledWith(
        "Error connecting to Document Creation Service",
      );

      errorSpy.mockRestore();
    });

    it("handles different error messages", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const err = new Error("Service unavailable");
      const req = { method: "GET", originalUrl: "/document-creation/status" };

      const statusMock = vi.fn().mockReturnThis();
      const sendMock = vi.fn();
      const res = {
        status: statusMock,
        send: sendMock,
      };

      proxyState.capturedConfig.onError(err, req, res);

      expect(errorSpy).toHaveBeenCalledWith(
        "Error proxying to Document Creation Service: Service unavailable",
      );
      expect(statusMock).toHaveBeenCalledWith(500);
      expect(sendMock).toHaveBeenCalledWith(
        "Error connecting to Document Creation Service",
      );

      errorSpy.mockRestore();
    });

    it("handles network errors", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const err = new Error("ECONNREFUSED");
      const req = { method: "POST", originalUrl: "/document-creation/upload" };

      const statusMock = vi.fn().mockReturnThis();
      const sendMock = vi.fn();
      const res = {
        status: statusMock,
        send: sendMock,
      };

      proxyState.capturedConfig.onError(err, req, res);

      expect(errorSpy).toHaveBeenCalledWith(
        "Error proxying to Document Creation Service: ECONNREFUSED",
      );
      expect(statusMock).toHaveBeenCalledWith(500);
      expect(sendMock).toHaveBeenCalledWith(
        "Error connecting to Document Creation Service",
      );

      errorSpy.mockRestore();
    });
  });

  describe("Configuration validation", () => {
    it("uses HTTP protocol for internal service", () => {
      expect(proxyState.capturedConfig.target).toMatch(/^http:\/\//);
    });

    it("targets port 6000", () => {
      expect(proxyState.capturedConfig.target).toContain(":6000");
    });

    it("targets sda-document-creation service", () => {
      expect(proxyState.capturedConfig.target).toContain("sda-document-creation");
    });

    it("pathRewrite removes the correct prefix", () => {
      const pathRewriteKey = Object.keys(proxyState.capturedConfig.pathRewrite)[0];
      expect(pathRewriteKey).toBe("^/document-creation");
      expect(proxyState.capturedConfig.pathRewrite[pathRewriteKey]).toBe("");
    });
  });

  describe("Middleware behavior", () => {
    it("can be invoked as Express middleware", () => {
      const mockReq = {} as any;
      const mockRes = {} as any;
      const mockNext = vi.fn();

      documentCreationProxy(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });
  });
});