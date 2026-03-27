import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const loggerMock = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
};

vi.mock("../config/logger.config", () => ({
  default: loggerMock,
}));

describe("container logging", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it("logs initialization details when NODE_ENV is not test", async () => {
    process.env.NODE_ENV = "development";

    await import("../container");

    expect(loggerMock.info).toHaveBeenCalledWith("[Container] Dependency injection container initialized");
    expect(loggerMock.info).toHaveBeenCalledWith(
      "[Container] Services:",
      expect.objectContaining({
        authService: "initialized",
        templateFavoriteService: "initialized",
        templateService: "initialized",
      })
    );
  });
});
