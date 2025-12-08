import { describe, expect, test, vi, beforeEach } from "vitest";
import { createProxyMiddleware } from "http-proxy-middleware";

// Mock http-proxy-middleware
vi.mock("http-proxy-middleware", () => ({
  createProxyMiddleware: vi.fn((config) => {
    // Return a mock middleware function
    return (req: any, res: any, next: any) => {
      // Store config for testing
      (mockMiddleware as any).config = config;
      next();
    };
  }),
}));

const mockMiddleware = vi.fn();

describe("dataFetchingMiddleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("should create proxy middleware with correct target URL", async () => {
    // Import after mocking
    const { dataFetchingProxy } = await import(
      "../../middlewares/dataFetchingMiddleware.js"
    );

    expect(createProxyMiddleware).toHaveBeenCalledWith({
      target: "http://sda-data-fetching:5000",
      changeOrigin: true,
      pathRewrite: {
        "^/data-fetching": "",
      },
    });
  });

  test("should configure changeOrigin as true", async () => {
    const { dataFetchingProxy } = await import(
      "../../middlewares/dataFetchingMiddleware.js"
    );

    const callArgs = vi.mocked(createProxyMiddleware).mock.calls[0][0];
    expect(callArgs.changeOrigin).toBe(true);
  });

  test("should configure pathRewrite to remove /data-fetching prefix", async () => {
    const { dataFetchingProxy } = await import(
      "../../middlewares/dataFetchingMiddleware.js"
    );

    const callArgs = vi.mocked(createProxyMiddleware).mock.calls[0][0];
    expect(callArgs.pathRewrite).toEqual({
      "^/data-fetching": "",
    });
  });

  test("should export dataFetchingProxy as a function", async () => {
    const { dataFetchingProxy } = await import(
      "../../middlewares/dataFetchingMiddleware.js"
    );

    expect(dataFetchingProxy).toBeDefined();
    expect(typeof dataFetchingProxy).toBe("function");
  });

  test("should use correct DATA_FETCHING_SERVICE_URL", async () => {
    const { dataFetchingProxy } = await import(
      "../../middlewares/dataFetchingMiddleware.js"
    );

    const callArgs = vi.mocked(createProxyMiddleware).mock.calls[0][0];
    expect(callArgs.target).toBe("http://sda-data-fetching:5000");
  });

  test("should have all required configuration properties", async () => {
    const { dataFetchingProxy } = await import(
      "../../middlewares/dataFetchingMiddleware.js"
    );

    const callArgs = vi.mocked(createProxyMiddleware).mock.calls[0][0];
    
    expect(callArgs).toHaveProperty("target");
    expect(callArgs).toHaveProperty("changeOrigin");
    expect(callArgs).toHaveProperty("pathRewrite");
  });
});