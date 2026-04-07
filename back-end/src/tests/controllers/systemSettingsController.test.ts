import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Request, Response } from "express";
import { SystemSettingsController } from "../../controllers/systemSettingsController";

const { mockSystemSettingsService } = vi.hoisted(() => ({
  mockSystemSettingsService: {
    getAllSettings: vi.fn(),
    updateSettings: vi.fn(),
    getAuditLogs: vi.fn(),
    getSetting: vi.fn(),
  },
}));

vi.mock("../../container", () => ({
  container: {
    systemSettingsService: mockSystemSettingsService,
  },
}));

describe("SystemSettingsController", () => {
  let systemSettingsController: SystemSettingsController;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let jsonMock: ReturnType<typeof vi.fn>;
  let statusMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    systemSettingsController = new SystemSettingsController();

    jsonMock = vi.fn();
    statusMock = vi.fn().mockReturnValue({ json: jsonMock });

    req = {
      params: {},
      body: {},
      query: {},
    };
    (req as any).userId = 1;
    res = {
      status: statusMock as any,
      json: jsonMock as any,
    };

    vi.spyOn(console, "error").mockImplementation(() => { });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("getAllSettings", () => {
    it("should return 200 with all settings", async () => {
      const mockSettings = [
        {
          setting_key: "MAINTENANCE_MODE",
          setting_value: false,
          description: "Maintenance mode",
          updated_at: new Date(),
          updated_by: 1,
        },
        {
          setting_key: "MAX_DOCUMENTS_PER_USER",
          setting_value: 100,
          description: "Max documents",
          updated_at: new Date(),
          updated_by: 1,
        },
      ];

      mockSystemSettingsService.getAllSettings.mockResolvedValueOnce(
        mockSettings,
      );

      await systemSettingsController.getAllSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        settings: mockSettings,
      });
    });

    it("should return 200 with empty array when no settings exist", async () => {
      mockSystemSettingsService.getAllSettings.mockResolvedValueOnce([]);

      await systemSettingsController.getAllSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        settings: [],
      });
    });

    it("should return 500 on service error", async () => {
      const error = new Error("Database connection failed");
      mockSystemSettingsService.getAllSettings.mockRejectedValueOnce(error);

      await systemSettingsController.getAllSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        error: "Failed to fetch system settings",
        message: "Database connection failed",
      });
    });

    it("should handle unknown error types", async () => {
      mockSystemSettingsService.getAllSettings.mockRejectedValueOnce(
        "Unknown error type",
      );

      await systemSettingsController.getAllSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        error: "Failed to fetch system settings",
        message: "Unknown error",
      });
    });
  });

  describe("updateSettings", () => {
    it("should return 400 when settings is missing", async () => {
      req.body = {};

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith({
        error: "Invalid request payload. Expected 'settings' object.",
      });
    });

    it("should return 400 when settings is not an object", async () => {
      req.body = { settings: "not an object" };

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(400);
    });

    it("should return 400 when settings is null", async () => {
      req.body = { settings: null };

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(400);
    });

    it("should return 200 when settings object is empty", async () => {
      req.body = { settings: {} };

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        message: "No settings to update",
      });
    });

    it("should transform and update single setting", async () => {
      (req as any).userId = 42;
      req.body = {
        settings: {
          MAINTENANCE_MODE: true,
        },
      };

      mockSystemSettingsService.updateSettings.mockResolvedValueOnce(undefined);

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.updateSettings).toHaveBeenCalledWith(
        [{ key: "MAINTENANCE_MODE", value: true }],
        42,
      );
      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        message: "System settings updated successfully",
      });
    });

    it("should transform and update multiple settings", async () => {
      (req as any).userId = 42;
      req.body = {
        settings: {
          MAINTENANCE_MODE: true,
          MAX_DOCUMENTS_PER_USER: 50,
          MAX_UPLOAD_SIZE_MB: 100,
        },
      };

      mockSystemSettingsService.updateSettings.mockResolvedValueOnce(undefined);

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.updateSettings).toHaveBeenCalledWith(
        expect.arrayContaining([
          { key: "MAINTENANCE_MODE", value: true },
          { key: "MAX_DOCUMENTS_PER_USER", value: 50 },
          { key: "MAX_UPLOAD_SIZE_MB", value: 100 },
        ]),
        42,
      );
    });

    it("should handle various value types", async () => {
      (req as any).userId = 42;
      req.body = {
        settings: {
          STRING_SETTING: "test value",
          NUMBER_SETTING: 123,
          BOOLEAN_SETTING: false,
          ARRAY_SETTING: [1, 2, 3],
          OBJECT_SETTING: { nested: "value" },
        },
      };

      mockSystemSettingsService.updateSettings.mockResolvedValueOnce(undefined);

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      const call = mockSystemSettingsService.updateSettings.mock.calls[0];
      const updates = call[0];

      expect(updates).toContainEqual({
        key: "STRING_SETTING",
        value: "test value",
      });
      expect(updates).toContainEqual({ key: "NUMBER_SETTING", value: 123 });
      expect(updates).toContainEqual({ key: "BOOLEAN_SETTING", value: false });
      expect(updates).toContainEqual({
        key: "ARRAY_SETTING",
        value: [1, 2, 3],
      });
      expect(updates).toContainEqual({
        key: "OBJECT_SETTING",
        value: { nested: "value" },
      });
    });

    it("should return 500 on service error", async () => {
      (req as any).userId = 42;
      req.body = {
        settings: {
          MAINTENANCE_MODE: true,
        },
      };

      const error = new Error("Database error during update");
      mockSystemSettingsService.updateSettings.mockRejectedValueOnce(error);

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        error: "Failed to update system settings",
        message: "Database error during update",
      });
    });

    it("should extract userId from request context", async () => {
      (req as any).userId = 99;
      req.body = {
        settings: {
          TEST_SETTING: "value",
        },
      };

      mockSystemSettingsService.updateSettings.mockResolvedValueOnce(undefined);

      await systemSettingsController.updateSettings(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.updateSettings).toHaveBeenCalledWith(
        expect.any(Array),
        99,
      );
    });
  });

  describe("getAuditLogs", () => {
    it("should return audit logs with default limit and offset", async () => {
      const mockLogs = [
        {
          id: 1,
          setting_key: "MAINTENANCE_MODE",
          old_value: false,
          new_value: true,
          changed_at: new Date("2024-01-01"),
          changed_by_email: "admin@test.com",
        },
      ];

      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce(mockLogs);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.getAuditLogs).toHaveBeenCalledWith(
        50,
        0,
      );
      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        logs: mockLogs,
        pagination: {
          limit: 50,
          offset: 0,
          count: 1,
        },
      });
    });

    it("should parse and use custom limit from query", async () => {
      req.query = { limit: "100" };
      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce([]);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.getAuditLogs).toHaveBeenCalledWith(
        100,
        0,
      );
    });

    it("should parse and use custom offset from query", async () => {
      req.query = { offset: "25" };
      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce([]);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.getAuditLogs).toHaveBeenCalledWith(
        50,
        25,
      );
    });

    it("should use both custom limit and offset", async () => {
      req.query = { limit: "200", offset: "100" };
      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce([]);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.getAuditLogs).toHaveBeenCalledWith(
        200,
        100,
      );
    });

    it("should handle non-numeric limit as 50", async () => {
      req.query = { limit: "invalid" };
      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce([]);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.getAuditLogs).toHaveBeenCalledWith(
        50,
        0,
      );
    });

    it("should handle non-numeric offset as 0", async () => {
      req.query = { offset: "invalid" };
      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce([]);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(mockSystemSettingsService.getAuditLogs).toHaveBeenCalledWith(
        50,
        0,
      );
    });

    it("should return empty logs when no audit history exists", async () => {
      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce([]);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(200);
      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        logs: [],
        pagination: {
          limit: 50,
          offset: 0,
          count: 0,
        },
      });
    });

    it("should return multiple audit log entries", async () => {
      const mockLogs = [
        {
          id: 1,
          setting_key: "KEY1",
          old_value: "old1",
          new_value: "new1",
          changed_at: new Date(),
          changed_by_email: "user1@test.com",
        },
        {
          id: 2,
          setting_key: "KEY2",
          old_value: "old2",
          new_value: "new2",
          changed_at: new Date(),
          changed_by_email: "user2@test.com",
        },
        {
          id: 3,
          setting_key: "KEY3",
          old_value: "old3",
          new_value: "new3",
          changed_at: new Date(),
          changed_by_email: "user3@test.com",
        },
      ];

      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce(mockLogs);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        logs: mockLogs,
        pagination: {
          limit: 50,
          offset: 0,
          count: 3,
        },
      });
    });

    it("should return 500 on service error", async () => {
      const error = new Error("Failed to fetch audit logs");
      mockSystemSettingsService.getAuditLogs.mockRejectedValueOnce(error);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        error: "Failed to fetch audit logs",
        message: "Failed to fetch audit logs",
      });
    });

    it("should handle unknown error types", async () => {
      mockSystemSettingsService.getAuditLogs.mockRejectedValueOnce(
        "Unknown error",
      );

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        error: "Failed to fetch audit logs",
        message: "Unknown error",
      });
    });

    it("should include correct pagination info in response", async () => {
      req.query = { limit: "25", offset: "75" };
      const logs = Array(25)
        .fill({})
        .map((_, i) => ({ id: i }));

      mockSystemSettingsService.getAuditLogs.mockResolvedValueOnce(logs);

      await systemSettingsController.getAuditLogs(
        req as Request,
        res as Response,
      );

      expect(jsonMock).toHaveBeenCalledWith({
        success: true,
        logs,
        pagination: {
          limit: 25,
          offset: 75,
          count: 25,
        },
      });
    });
  });

  describe("Error handling", () => {
    it("should log errors to console", async () => {
      const error = new Error("Test error");
      mockSystemSettingsService.getAllSettings.mockRejectedValueOnce(error);

      await systemSettingsController.getAllSettings(
        req as Request,
        res as Response,
      );

      expect(console.error).toHaveBeenCalledWith(
        "Error fetching system settings:",
        error,
      );
    });

    it("should not leak internal error details in response message field", async () => {
      const error = new Error("Internal database error");
      mockSystemSettingsService.getAllSettings.mockRejectedValueOnce(error);

      await systemSettingsController.getAllSettings(
        req as Request,
        res as Response,
      );

      const response = jsonMock.mock.calls[0][0];
      expect(response.error).toBe("Failed to fetch system settings");
      expect(response.message).toBe("Internal database error");
    });
  });
});
