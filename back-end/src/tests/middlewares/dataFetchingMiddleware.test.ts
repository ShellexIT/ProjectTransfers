import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";

// Create a hoisted state to capture the config
const proxyState = vi.hoisted(() => ({
  capturedConfigs: [] as any[],
}));


// Mock http-proxy-middleware BEFORE any imports
vi.mock("http-proxy-middleware", () => ({
  createProxyMiddleware: vi.fn((config) => {
    proxyState.capturedConfigs.push(config);
    return (_req: any, _res: any, next: any) => next();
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
    expect(proxyState.capturedConfigs[0].changeOrigin).toBe(true);
  });

  test("should configure pathRewrite to remove /data-fetching prefix", () => {
    expect(proxyState.capturedConfigs[0].pathRewrite).toEqual({
      "^/data-fetching": "",
    });
  });

  test("should use correct DATA_FETCHING_SERVICE_URL", () => {
    expect(proxyState.capturedConfigs[0].target).toBe("http://sda-data-fetching:5000");
  });

  test("should have all required configuration properties", () => {
    expect(proxyState.capturedConfigs[0]).toHaveProperty("target");
    expect(proxyState.capturedConfigs[0]).toHaveProperty("changeOrigin");
    expect(proxyState.capturedConfigs[0]).toHaveProperty("pathRewrite");
  });

  test("should create middleware function that can be called", () => {
    const mockReq = {} as any;
    const mockRes = {} as any;
    const mockNext = vi.fn();

    dataFetchingProxy(mockReq, mockRes, mockNext);

    expect(mockNext).toHaveBeenCalled();
  });
});