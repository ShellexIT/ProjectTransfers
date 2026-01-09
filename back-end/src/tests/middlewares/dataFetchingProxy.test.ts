import { describe, expect, test, vi } from "vitest";

// Hoisted state to capture config passed to createProxyMiddleware
const proxyState = vi.hoisted(() => ({
  capturedConfigs: [] as any[],
}));

// Mock http-proxy-middleware BEFORE importing the module under test
vi.mock("http-proxy-middleware", () => ({
  createProxyMiddleware: vi.fn((config: any) => {
    proxyState.capturedConfigs.push(config);
    return (_req: any, _res: any, next: any) => next();
  }),
}));

// Import after mocking
import { dataFetchingProxy } from "../../middlewares/dataFetchingMiddleware";
import { createProxyMiddleware } from "http-proxy-middleware";

describe("dataFetchingProxy configuration", () => {
  test("should export dataFetchingProxy", () => {
    expect(dataFetchingProxy).toBeDefined();
  });

  test("should create proxy with correct target URL and options", () => {
    expect(createProxyMiddleware).toHaveBeenCalled();

    const cfg = proxyState.capturedConfigs[0];
    expect(cfg).toBeDefined();
    expect(cfg.target).toBe("http://sda-data-fetching:5000");
    expect(cfg.changeOrigin).toBe(true);
    expect(cfg.pathRewrite).toEqual({ "^/data-fetching": "" });
  });

  test("created middleware should call next", () => {
    const mockReq = {} as any;
    const mockRes = {} as any;
    const mockNext = vi.fn();

    // dataFetchingProxy is the middleware produced by our mocked createProxyMiddleware
    dataFetchingProxy(mockReq, mockRes, mockNext);

    expect(mockNext).toHaveBeenCalled();
  });
});
