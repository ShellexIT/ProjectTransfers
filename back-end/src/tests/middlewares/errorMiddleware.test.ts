import { errorMiddleware, BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError, InternalServerError } from "../../middlewares/errorMiddleware";
import { Request, Response, NextFunction } from "express";
import { describe, it, expect, beforeEach, vi } from "vitest";
import logger from "../../config/logger.config";

// Mock the logger
vi.mock("../../config/logger.config", () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    http: vi.fn(),
  },
}));

describe("errorMiddleware", () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();
    
    req = {
      method: "GET",
      url: "/test",
      path: "/test",
      ip: "127.0.0.1",
      socket: {
        remoteAddress: "127.0.0.1",
      } as any,
      get: vi.fn((header: string) => {
        if (header === "user-agent") return "test-agent";
        return undefined;
      }),
      requestId: "test-request-id",
    } as Partial<Request>;

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as Partial<Response>;

    next = vi.fn();
  });

  it("should return 500 status code and generic error message when no status is provided", () => {
    const error = new Error("Something went wrong");

    errorMiddleware(error, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          message: "Something went wrong",
          statusCode: 500,
        }),
        requestId: "test-request-id",
        timestamp: expect.any(String),
      })
    );
    expect(logger.error).toHaveBeenCalledWith(
      "Server error occurred",
      expect.any(Object)
    );
  });

  it("should return custom status code and message if provided in the error object", () => {
    const error: any = new Error("Bad Request");
    error.statusCode = 400;

    errorMiddleware(error, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          message: "Bad Request",
          statusCode: 400,
        }),
        requestId: "test-request-id",
        timestamp: expect.any(String),
      })
    );
    expect(logger.warn).toHaveBeenCalledWith(
      "Client error occurred",
      expect.any(Object)
    );
  });

  it("should include stack trace in development mode", () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    
    const error = new Error("Dev Error");

    errorMiddleware(error, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          message: "Dev Error",
          statusCode: 500,
          stack: expect.any(String),
        }),
      })
    );

    process.env.NODE_ENV = originalEnv;
  });

  it("should not include stack trace in production mode", () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    
    const error = new Error("Prod Error");

    errorMiddleware(error, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(500);
    
    const jsonCall = (res.json as any).mock.calls[0][0];
    expect(jsonCall.error.stack).toBeUndefined();
    expect(jsonCall.error.details).toBeUndefined();

    process.env.NODE_ENV = originalEnv;
  });
});

describe("Custom Error Classes", () => {
  it("should create BadRequestError with correct status", () => {
    const error = new BadRequestError("Invalid input");
    expect(error.message).toBe("Invalid input");
    expect(error.statusCode).toBe(400);
  });

  it("should create UnauthorizedError with correct status", () => {
    const error = new UnauthorizedError("Not authenticated");
    expect(error.message).toBe("Not authenticated");
    expect(error.statusCode).toBe(401);
  });

  it("should create ForbiddenError with correct status", () => {
    const error = new ForbiddenError("Access denied");
    expect(error.message).toBe("Access denied");
    expect(error.statusCode).toBe(403);
  });

  it("should create NotFoundError with correct status", () => {
    const error = new NotFoundError("User not found");
    expect(error.message).toBe("User not found");
    expect(error.statusCode).toBe(404);
  });

  it("should create ConflictError with correct status", () => {
    const error = new ConflictError("Email already exists");
    expect(error.message).toBe("Email already exists");
    expect(error.statusCode).toBe(409);
  });

  it("should create InternalServerError with correct status", () => {
    const error = new InternalServerError("Something went wrong");
    expect(error.message).toBe("Something went wrong");
    expect(error.statusCode).toBe(500);
  });
});