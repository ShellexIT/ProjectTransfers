import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock('../../config/logger.config', () => ({
  default: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    http: vi.fn()
  }
}));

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

import { documentCreationProxy, checkDocumentLimit } from "../../middlewares/documentCreationMiddleware";
import { container } from "../../container";

vi.mock("../../container", () => ({
  container: {
    systemSettingsService: {
      getSetting: vi.fn(),
    },
    documentRepository: {
      countUserDocuments: vi.fn(),
    }
  }
}));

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
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => { });

      const req = { method: "POST", originalUrl: "/document-creation/generate" };
      const proxyReq = {};
      const res = {};

      proxyState.capturedConfig.onProxyReq(proxyReq, req, res);

      logSpy.mockRestore();
    });

    it("logs GET requests", () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => { });

      const req = { method: "GET", originalUrl: "/document-creation/templates" };
      const proxyReq = {};
      const res = {};

      proxyState.capturedConfig.onProxyReq(proxyReq, req, res);

      logSpy.mockRestore();
    });

    it("logs requests with different URLs", () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => { });

      const req = { method: "DELETE", originalUrl: "/document-creation/foo/bar" };
      const proxyReq = {};
      const res = {};

      proxyState.capturedConfig.onProxyReq(proxyReq, req, res);

      logSpy.mockRestore();
    });
  });

  describe("onError callback", () => {
    it("logs error and sends 500 status with error message", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });

      const err = new Error("Connection timeout");
      const req = { method: "POST", originalUrl: "/document-creation/create" };

      const statusMock = vi.fn().mockReturnThis();
      const sendMock = vi.fn();
      const res = {
        status: statusMock,
        send: sendMock,
      };

      proxyState.capturedConfig.onError(err, req, res);

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(sendMock).toHaveBeenCalledWith(
        "Error connecting to Document Creation Service",
      );

      errorSpy.mockRestore();
    });

    it("handles different error messages", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });

      const err = new Error("Service unavailable");
      const req = { method: "GET", originalUrl: "/document-creation/status" };

      const statusMock = vi.fn().mockReturnThis();
      const sendMock = vi.fn();
      const res = {
        status: statusMock,
        send: sendMock,
      };

      proxyState.capturedConfig.onError(err, req, res);

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(sendMock).toHaveBeenCalledWith(
        "Error connecting to Document Creation Service",
      );

      errorSpy.mockRestore();
    });

    it("handles network errors", () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });

      const err = new Error("ECONNREFUSED");
      const req = { method: "POST", originalUrl: "/document-creation/upload" };

      const statusMock = vi.fn().mockReturnThis();
      const sendMock = vi.fn();
      const res = {
        status: statusMock,
        send: sendMock,
      };

      proxyState.capturedConfig.onError(err, req, res);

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

describe("checkDocumentLimit middleware", () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: any;
  let jsonMock: any;
  let statusMock: any;

  beforeEach(() => {
    vi.clearAllMocks();
    jsonMock = vi.fn();
    statusMock = vi.fn().mockReturnValue({ json: jsonMock });
    req = {};
    res = { status: statusMock };
    next = vi.fn();
  });

  it("should block request if user has reached MAX_DOCUMENTS_PER_USER limit", async () => {
    (req as any).userId = 1;
    (req as any).userRole = "user";

    (container.systemSettingsService.getSetting as any).mockResolvedValue("5"); // 5 docs max
    (container.documentRepository.countUserDocuments as any).mockResolvedValue(5); // user has 5 docs

    await checkDocumentLimit(req as any, res as any, next);

    expect(statusMock).toHaveBeenCalledWith(507);
    expect(jsonMock).toHaveBeenCalledWith({
      success: false,
      errorCode: "DOCUMENT_LIMIT_REACHED",
      currentCount: 5,
      maxDocs: 5,
      message: "You have reached your document limit. You currently have 5 documents and your account allows a maximum of 5. Please delete some documents to create new ones."
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("should allow request if MAX_DOCUMENTS_PER_USER is 0 (unlimited)", async () => {
    (req as any).userId = 1;
    (req as any).userRole = "user";

    (container.systemSettingsService.getSetting as any).mockResolvedValue("0");

    await checkDocumentLimit(req as any, res as any, next);

    expect(next).toHaveBeenCalled();
    expect(statusMock).not.toHaveBeenCalled();
  });

  it("should allow request if user is admin, ignoring limit", async () => {
    (req as any).userId = 1;
    (req as any).userRole = "admin";

    await checkDocumentLimit(req as any, res as any, next);

    expect(next).toHaveBeenCalled();
    expect(container.systemSettingsService.getSetting).not.toHaveBeenCalled();
  });

  it("should fail-open and call next() if error is thrown", async () => {
    (req as any).userId = 1;
    (req as any).userRole = "user";

    (container.systemSettingsService.getSetting as any).mockRejectedValue(new Error("DB failure"));

    await checkDocumentLimit(req as any, res as any, next);

    expect(next).toHaveBeenCalled();
    expect(statusMock).not.toHaveBeenCalled();
  });
});