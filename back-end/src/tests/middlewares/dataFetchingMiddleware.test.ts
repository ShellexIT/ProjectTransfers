import { describe, it, expect, vi } from "vitest";

// Hoisted captured state so vi.mock factory can push into it
const proxyState = vi.hoisted(() => ({ capturedConfigs: [] as any[] }));

vi.mock("http-proxy-middleware", () => ({
  createProxyMiddleware: vi.fn((config: any) => {
    proxyState.capturedConfigs.push(config);
    // return a noop middleware
    return (_req: any, _res: any, next: any) => next();
  }),
}));

// Import module under test AFTER mocking
import "../../middlewares/dataFetchingMiddleware";

describe("dataFetchingMiddleware onError", () => {
  it("upload config onError writes 502 JSON response", () => {
    const uploadConfig = proxyState.capturedConfigs.find((c) => typeof c.onError === "function");
    expect(uploadConfig).toBeDefined();

    // Mock response that records writeHead and end
    const recorded: any = {};
    const mockRes: any = {
      writeHead: (status: number, _headers: any) => {
        recorded.status = status;
      },
      end: (body: any) => {
        recorded.body = body;
      },
    };

    const err = new Error("Proxy error");
    // Call the onError handler
    uploadConfig.onError(err, {} as any, mockRes);

    expect(recorded.status).toBe(502);
    expect(JSON.parse(recorded.body)).toEqual({ success: false, message: "Proxy error", error: "Proxy error" });
  });
});
