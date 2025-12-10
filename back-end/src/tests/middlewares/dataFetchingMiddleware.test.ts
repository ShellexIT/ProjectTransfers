import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";

// Create a hoisted state to capture the config
const proxyState = vi.hoisted(() => ({
  capturedConfig: null as any,
}));

// Mock http-proxy-middleware BEFORE any imports
vi.mock("http-proxy-middleware", () => ({
  createProxyMiddleware: vi.fn((config) => {
    proxyState.capturedConfig = config;
    return (req: any, res: any, next: any) => {
      next();
    };
  }),
}));

// Import AFTER mocking
import { dataFetchingProxy } from "../../middlewares/dataFetchingMiddleware.js";
import { createProxyMiddleware } from "http-proxy-middleware";

describe("dataFetchingMiddleware", () => {
  test("should export dataFetchingProxy", () => {
    expect(dataFetchingProxy).toBeDefined();
  });

  test("should create proxy with correct target URL", () => {
    expect(createProxyMiddleware).toHaveBeenCalledWith({
      target: "http://sda-data-fetching:5000",
      changeOrigin: true,
      pathRewrite: {
        "^/data-fetching": "",
      },
    });
  });

  test("should configure changeOrigin as true", () => {
    expect(proxyState.capturedConfig.changeOrigin).toBe(true);
  });

  test("should configure pathRewrite to remove /data-fetching prefix", () => {
    expect(proxyState.capturedConfig.pathRewrite).toEqual({
      "^/data-fetching": "",
    });
  });

  test("should use correct DATA_FETCHING_SERVICE_URL", () => {
    expect(proxyState.capturedConfig.target).toBe("http://sda-data-fetching:5000");
  });

  test("should have all required configuration properties", () => {
    expect(proxyState.capturedConfig).toHaveProperty("target");
    expect(proxyState.capturedConfig).toHaveProperty("changeOrigin");
    expect(proxyState.capturedConfig).toHaveProperty("pathRewrite");
  });

  test("should create middleware function that can be called", () => {
    const mockReq = {} as any;
    const mockRes = {} as any;
    const mockNext = vi.fn();

    dataFetchingProxy(mockReq, mockRes, mockNext);

    expect(mockNext).toHaveBeenCalled();
  });
});