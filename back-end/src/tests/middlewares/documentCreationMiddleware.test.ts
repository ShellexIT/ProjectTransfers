import { describe, it, expect, vi } from "vitest";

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
  it("is defined", () => {
    expect(documentCreationProxy).toBeDefined();
  });

  it("uses the correct target and pathRewrite", () => {
    expect(proxyState.capturedConfig.target).toBe(
      "http://sda-document-creation:6000",
    );
    expect(proxyState.capturedConfig.changeOrigin).toBe(true);
    expect(
      proxyState.capturedConfig.pathRewrite["^/document-creation"],
    ).toBe("");
  });

  it("logs on proxy request via onProxyReq", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const req = { method: "GET", originalUrl: "/document-creation/foo" };
    const proxyReq = {};
    const res = {};

    proxyState.capturedConfig.onProxyReq(proxyReq, req, res);

    expect(logSpy).toHaveBeenCalledWith(
      "Forwarding request to Document Creation Service: GET /document-creation/foo",
    );

    logSpy.mockRestore();
  });

  it("logs and sends 500 on error via onError", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const err = new Error("boom");
    const req = { method: "GET", originalUrl: "/document-creation/foo" };

    const statusMock = vi.fn().mockReturnThis();
    const sendMock = vi.fn();
    const res = {
      status: statusMock,
      send: sendMock,
    };

    proxyState.capturedConfig.onError(err, req, res);

    expect(errorSpy).toHaveBeenCalledWith(
      "Error proxying to Document Creation Service: boom",
    );
    expect(statusMock).toHaveBeenCalledWith(500);
    expect(sendMock).toHaveBeenCalledWith(
      "Error connecting to Document Creation Service",
    );

    errorSpy.mockRestore();
  });
});
