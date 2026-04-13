import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Pool } from "pg";
import { SystemSettingsService } from "../../services/systemSettingsService";
import logger from "../../config/logger.config";

describe("SystemSettingsService", () => {
  let mockPool: any;
  let systemSettingsService: SystemSettingsService;

  beforeEach(() => {
    vi.useFakeTimers();
    mockPool = {
      query: vi.fn(),
      connect: vi.fn(),
    };
    systemSettingsService = new SystemSettingsService(
      mockPool as unknown as Pool,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe("constructor", () => {
    it("should initialize with empty cache", () => {
      expect(systemSettingsService["cache"]).toBeInstanceOf(Map);
      expect(systemSettingsService["cache"].size).toBe(0);
    });

    it("should initiate defaults async without blocking construction", async () => {
      const logSpy = vi.spyOn(console, "error").mockImplementation(() => { });

      // Constructor should complete immediately
      const service = new SystemSettingsService(mockPool as unknown as Pool);
      expect(service).toBeDefined();

      logSpy.mockRestore();
    });
  });

  describe("initializeDefaults", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("should construct without blocking", () => {
      const queryMock = vi.fn().mockResolvedValue({ rows: [] });
      const poolMock = { query: queryMock, connect: vi.fn() };

      // Service construction should complete immediately
      const service = new SystemSettingsService(poolMock as unknown as Pool);
      expect(service).toBeDefined();
    });

    it("should handle initialization errors without throwing", () => {
      const loggerErrorSpy = vi
        .spyOn(logger, "error")
        .mockImplementation(() => logger);
      const poolMock = {
        query: vi.fn().mockRejectedValue(new Error("DB error")),
        connect: vi.fn(),
      };

      // Should not throw
      const service = new SystemSettingsService(poolMock as unknown as Pool);
      expect(service).toBeDefined();

      // Cleanup
      loggerErrorSpy.mockRestore();
    });

    it("should create tables and insert default settings", async () => {
      const logSpy = vi.spyOn(logger, "info").mockImplementation(() => logger);
      const queryMock = vi.fn().mockResolvedValue({ rows: [] });
      const poolMock = { query: queryMock, connect: vi.fn() };

      // Instantiate without constructor to test method directly
      const service = Object.create(SystemSettingsService.prototype);
      service.db = poolMock;
      service.cache = new Map();
      service.lastCacheUpdate = 0;
      service.CACHE_TTL_MS = 60000;

      const initPromise = service["initializeDefaults"](1);
      await vi.advanceTimersByTimeAsync(3000);
      await initPromise;

      expect(queryMock).toHaveBeenCalledTimes(5); // 1 schema, 3 inserts, 1 refresh cache
      expect(queryMock.mock.calls[0][0]).toContain("CREATE TABLE IF NOT EXISTS \"system_settings\"");
      expect(queryMock.mock.calls[1][0]).toContain("INSERT INTO \"system_settings\"");

      logSpy.mockRestore();
    });

    it("should retry on failure", async () => {
      const consoleErrorSpy = vi.spyOn(logger, "error").mockImplementation(() => logger);
      const consoleLogSpy = vi.spyOn(logger, "info").mockImplementation(() => logger);
      const queryMock = vi.fn()
        .mockRejectedValueOnce(new Error("DB error 1")) // first attempt fails
        .mockResolvedValue({ rows: [] }); // succeeding attempts

      const poolMock = { query: queryMock, connect: vi.fn() };

      const service = Object.create(SystemSettingsService.prototype);
      service.db = poolMock;
      service.cache = new Map();
      service.lastCacheUpdate = 0;
      service.CACHE_TTL_MS = 60000;

      const initPromise = service["initializeDefaults"](2);

      // Delay before first attempt
      await vi.advanceTimersByTimeAsync(3000);
      // Wait for error handling and retry delay
      await vi.advanceTimersByTimeAsync(5000);

      await initPromise;

      expect(consoleErrorSpy).toHaveBeenCalled();
      // 1 failed + (1 schema + 3 inserts + 1 refresh) = 6 calls
      expect(queryMock).toHaveBeenCalledTimes(6);

      consoleErrorSpy.mockRestore();
      consoleLogSpy.mockRestore();
    });
  });

  describe("refreshCache", () => {
    it("should populate cache from database", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [
          { setting_key: "MAINTENANCE_MODE", setting_value: false },
          { setting_key: "MAX_DOCUMENTS_PER_USER", setting_value: 0 },
        ],
      });

      await systemSettingsService["refreshCache"]();

      expect(systemSettingsService["cache"].get("MAINTENANCE_MODE")).toBe(
        false,
      );
      expect(systemSettingsService["cache"].get("MAX_DOCUMENTS_PER_USER")).toBe(
        0,
      );
      expect(systemSettingsService["cache"].size).toBe(2);
    });

    it("should update lastCacheUpdate timestamp", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });
      const beforeTime = Date.now();

      await systemSettingsService["refreshCache"]();

      const afterTime = Date.now();
      const lastUpdate = systemSettingsService["lastCacheUpdate"];
      expect(lastUpdate).toBeGreaterThanOrEqual(beforeTime);
      expect(lastUpdate).toBeLessThanOrEqual(afterTime);
    });

    it("should handle empty result set", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await systemSettingsService["refreshCache"]();

      expect(systemSettingsService["cache"].size).toBe(0);
    });
  });

  describe("ensureCache", () => {
    it("should refresh cache if TTL expired", async () => {
      const refreshSpy = vi.spyOn(systemSettingsService, "refreshCache" as any);
      mockPool.query.mockResolvedValue({ rows: [] });

      // Set lastCacheUpdate to old time
      systemSettingsService["lastCacheUpdate"] = 0;

      await systemSettingsService["ensureCache"]();

      expect(refreshSpy).toHaveBeenCalled();
    });

    it("should not refresh cache if TTL not expired", async () => {
      const refreshSpy = vi.spyOn(systemSettingsService, "refreshCache" as any);

      // Set recent cache update
      systemSettingsService["lastCacheUpdate"] = Date.now() - 10000; // 10 seconds ago

      await systemSettingsService["ensureCache"]();

      expect(refreshSpy).not.toHaveBeenCalled();
    });
  });

  describe("getSetting", () => {
    it("should return cached setting value", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [{ setting_key: "MAINTENANCE_MODE", setting_value: false }],
      });

      await systemSettingsService["refreshCache"]();
      const value = await systemSettingsService.getSetting("MAINTENANCE_MODE");

      expect(value).toBe(false);
    });

    it("should return undefined for non-existent setting", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await systemSettingsService["refreshCache"]();
      const value = await systemSettingsService.getSetting("NON_EXISTENT");

      expect(value).toBeUndefined();
    });

    it("should ensure cache before returning", async () => {
      const ensureSpy = vi.spyOn(systemSettingsService, "ensureCache" as any);
      mockPool.query.mockResolvedValue({ rows: [] });

      await systemSettingsService.getSetting("ANY_KEY");

      expect(ensureSpy).toHaveBeenCalled();
    });
  });

  describe("getAllSettings", () => {
    it("should return all settings from database", async () => {
      const mockSettings = [
        {
          setting_key: "MAINTENANCE_MODE",
          setting_value: false,
          description: "Test 1",
          updated_at: new Date(),
          updated_by: 1,
        },
        {
          setting_key: "MAX_DOCUMENTS_PER_USER",
          setting_value: 100,
          description: "Test 2",
          updated_at: new Date(),
          updated_by: 2,
        },
      ];

      mockPool.query.mockResolvedValueOnce({ rows: mockSettings });

      const result = await systemSettingsService.getAllSettings();

      expect(result).toHaveLength(2);
      expect(result[0].setting_key).toBe("MAINTENANCE_MODE");
      expect(result[1].setting_key).toBe("MAX_DOCUMENTS_PER_USER");
    });

    it("should handle empty settings", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      const result = await systemSettingsService.getAllSettings();

      expect(result).toEqual([]);
    });

    it("should order results by setting_key", async () => {
      mockPool.query.mockResolvedValueOnce({
        rows: [
          { setting_key: "A_SETTINGS", setting_value: 1 },
          { setting_key: "Z_SETTINGS", setting_value: 26 },
        ],
      });

      await systemSettingsService.getAllSettings();

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("ORDER BY setting_key ASC"),
      );
    });
  });

  describe("updateSettings", () => {
    it("should update single setting and create audit log", async () => {
      const mockClient = {
        query: vi.fn(),
        release: vi.fn(),
      };
      mockPool.connect.mockResolvedValueOnce(mockClient);

      // Mock responses for: BEGIN, SELECT current value, UPDATE, INSERT audit, COMMIT
      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ setting_value: false }] }) // SELECT old value
        .mockResolvedValueOnce({}) // UPDATE
        .mockResolvedValueOnce({}) // INSERT audit
        .mockResolvedValueOnce({}); // COMMIT

      await systemSettingsService.updateSettings(
        [{ key: "MAINTENANCE_MODE", value: true }],
        1,
      );

      expect(mockClient.query).toHaveBeenCalledWith("BEGIN");
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE "system_settings"'),
        expect.arrayContaining([true, 1, "MAINTENANCE_MODE"]),
      );
      expect(mockClient.query).toHaveBeenCalledWith("COMMIT");
      expect(mockClient.release).toHaveBeenCalled();
    });

    it("should update multiple settings in single transaction", async () => {
      const mockClient = {
        query: vi.fn(),
        release: vi.fn(),
      };
      mockPool.connect.mockResolvedValueOnce(mockClient);

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ setting_value: false }] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [{ setting_value: 0 }] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({}); // COMMIT

      const updates = [
        { key: "MAINTENANCE_MODE", value: true },
        { key: "MAX_DOCUMENTS_PER_USER", value: 50 },
      ];

      await systemSettingsService.updateSettings(updates, 2);

      expect(mockClient.query).toHaveBeenCalledWith("BEGIN");
      expect(mockClient.query).toHaveBeenCalledWith("COMMIT");
    });

    it("should skip update if value has not changed", async () => {
      const mockClient = {
        query: vi.fn(),
        release: vi.fn(),
      };
      mockPool.connect.mockResolvedValueOnce(mockClient);

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ setting_value: true }] }) // Current value = true
        .mockResolvedValueOnce({}); // COMMIT (no UPDATE/INSERT since value unchanged)

      await systemSettingsService.updateSettings(
        [{ key: "MAINTENANCE_MODE", value: true }], // Same value as current
        1,
      );

      // Should not have UPDATE or INSERT calls
      const calls = mockClient.query.mock.calls;
      const hasUpdate = calls.some((call: any[]) =>
        call[0]?.includes("UPDATE"),
      );
      const hasInsert = calls.some((call: any[]) =>
        call[0]?.includes("INSERT"),
      );
      expect(hasUpdate).toBe(false);
      expect(hasInsert).toBe(false);
    });

    it("should rollback on error", async () => {
      const mockClient = {
        query: vi.fn(),
        release: vi.fn(),
      };
      mockPool.connect.mockResolvedValueOnce(mockClient);

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockRejectedValueOnce(new Error("Query failed")); // Error in UPDATE

      await expect(
        systemSettingsService.updateSettings(
          [{ key: "MAINTENANCE_MODE", value: true }],
          1,
        ),
      ).rejects.toThrow("Query failed");

      expect(mockClient.query).toHaveBeenCalledWith("ROLLBACK");
      expect(mockClient.release).toHaveBeenCalled();
    });

    it("should invalidate cache after successful update", async () => {
      const mockClient = {
        query: vi.fn(),
        release: vi.fn(),
      };
      mockPool.connect.mockResolvedValueOnce(mockClient);

      mockClient.query
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [{ setting_value: false }] })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({});

      systemSettingsService["lastCacheUpdate"] = Date.now();

      await systemSettingsService.updateSettings(
        [{ key: "MAINTENANCE_MODE", value: true }],
        1,
      );

      expect(systemSettingsService["lastCacheUpdate"]).toBe(0);
    });

    it("should handle empty updates array gracefully", async () => {
      const mockClient = {
        query: vi.fn(),
        release: vi.fn(),
      };
      mockPool.connect.mockResolvedValueOnce(mockClient);

      mockClient.query.mockResolvedValueOnce({}).mockResolvedValueOnce({});

      await systemSettingsService.updateSettings([], 1);

      expect(mockClient.query).toHaveBeenCalledWith("BEGIN");
      expect(mockClient.query).toHaveBeenCalledWith("COMMIT");
    });
  });

  describe("getAuditLogs", () => {
    it("should return audit logs with user info", async () => {
      const mockLogs = [
        {
          id: 1,
          setting_key: "MAINTENANCE_MODE",
          old_value: false,
          new_value: true,
          changed_at: new Date("2024-01-01"),
          changed_by_email: "admin@test.com",
          changed_by_username: "admin",
        },
      ];

      mockPool.query.mockResolvedValueOnce({ rows: mockLogs });

      const result = await systemSettingsService.getAuditLogs(50, 0);

      expect(result).toHaveLength(1);
      expect(result[0].setting_key).toBe("MAINTENANCE_MODE");
      expect(result[0].changed_by_email).toBe("admin@test.com");
    });

    it("should apply limit and offset correctly", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await systemSettingsService.getAuditLogs(100, 50);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("LIMIT"),
        [100, 50],
      );
    });

    it("should use default limit of 50 when not specified", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await systemSettingsService.getAuditLogs();

      expect(mockPool.query).toHaveBeenCalledWith(expect.any(String), [50, 0]);
    });

    it("should use default offset of 0 when not specified", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await systemSettingsService.getAuditLogs(100);

      expect(mockPool.query).toHaveBeenCalledWith(expect.any(String), [100, 0]);
    });

    it("should order results by changed_at descending", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      await systemSettingsService.getAuditLogs();

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining("ORDER BY a.changed_at DESC"),
        expect.any(Array),
      );
    });

    it("should handle logs with null changed_by user", async () => {
      const mockLogs = [
        {
          id: 1,
          setting_key: "MAX_UPLOAD_SIZE_MB",
          old_value: 50,
          new_value: 100,
          changed_at: new Date(),
          changed_by_email: null,
          changed_by_username: null,
        },
      ];

      mockPool.query.mockResolvedValueOnce({ rows: mockLogs });

      const result = await systemSettingsService.getAuditLogs();

      expect(result[0].changed_by_email).toBeNull();
      expect(result[0].changed_by_username).toBeNull();
    });

    it("should return empty array when no logs exist", async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] });

      const result = await systemSettingsService.getAuditLogs();

      expect(result).toEqual([]);
    });
  });

  describe("Cache TTL", () => {
    it("should have 60 second cache TTL", async () => {
      expect(systemSettingsService["CACHE_TTL_MS"]).toBe(60000);
    });

    it("should expire cache after TTL", async () => {
      mockPool.query.mockResolvedValue({
        rows: [{ setting_key: "TEST", setting_value: "value1" }],
      });

      // Initial load
      await systemSettingsService["refreshCache"]();
      systemSettingsService["lastCacheUpdate"] = Date.now() - 61000; // 61 seconds ago

      // Next ensure should refresh
      const refreshSpy = vi.spyOn(systemSettingsService, "refreshCache" as any);
      await systemSettingsService["ensureCache"]();

      expect(refreshSpy).toHaveBeenCalled();
    });
  });
});
