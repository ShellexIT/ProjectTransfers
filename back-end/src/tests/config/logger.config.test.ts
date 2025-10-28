import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Logger Configuration', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalLogDir = process.env.LOG_DIR;

  beforeEach(() => {
    // Clear module cache to get fresh logger instance
    vi.resetModules();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    process.env.LOG_DIR = originalLogDir;
  });

  afterAll(() => {
    // Clean up test log directories if they exist
    const testLogDir = path.join(process.cwd(), 'logs', 'back-end');
    if (fs.existsSync(testLogDir)) {
      try {
        fs.rmSync(testLogDir, { recursive: true, force: true });
      } catch (error) {
        // Ignore cleanup errors
      }
    }
  });

  describe('Log Directory Creation', () => {
    it('should create log directory if it does not exist', async () => {
      const testLogDir = path.join(process.cwd(), 'logs', 'back-end-test-1');
      process.env.LOG_DIR = testLogDir;

      // Remove directory if it exists
      if (fs.existsSync(testLogDir)) {
        fs.rmSync(testLogDir, { recursive: true, force: true });
      }

      // Import logger which should create the directory
      await import('../../config/logger.config.js');

      expect(fs.existsSync(testLogDir)).toBe(true);

      // Cleanup
      fs.rmSync(testLogDir, { recursive: true, force: true });
    });

    it('should not throw error if log directory already exists', async () => {
      const testLogDir = path.join(process.cwd(), 'logs', 'back-end-test-2');
      process.env.LOG_DIR = testLogDir;

      // Create directory first
      fs.mkdirSync(testLogDir, { recursive: true });

      // Should not throw
      await expect(import('../../config/logger.config.js')).resolves.toBeDefined();

      // Cleanup
      fs.rmSync(testLogDir, { recursive: true, force: true });
    });

    it('should use custom LOG_DIR from environment variable', async () => {
      const customLogDir = path.join(process.cwd(), 'custom-logs-test');
      process.env.LOG_DIR = customLogDir;

      if (fs.existsSync(customLogDir)) {
        fs.rmSync(customLogDir, { recursive: true, force: true });
      }

      await import('../../config/logger.config.js');

      expect(fs.existsSync(customLogDir)).toBe(true);

      // Cleanup
      fs.rmSync(customLogDir, { recursive: true, force: true });
    });

    it('should use default log directory when LOG_DIR is not set', async () => {
      delete process.env.LOG_DIR;

      const defaultLogDir = path.join(process.cwd(), 'logs', 'back-end');

      await import('../../config/logger.config.js');

      expect(fs.existsSync(defaultLogDir)).toBe(true);
    });
  });

  describe('Logger Instance', () => {
    it('should export a logger instance', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(logger).toBeDefined();
      expect(typeof logger.error).toBe('function');
      expect(typeof logger.warn).toBe('function');
      expect(typeof logger.info).toBe('function');
      expect(typeof logger.http).toBe('function');
      expect(typeof logger.debug).toBe('function');
    });

    it('should set log level to debug in development mode', async () => {
      process.env.NODE_ENV = 'development';

      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(logger.level).toBe('debug');
    });

    it('should set log level to info in production mode', async () => {
      process.env.NODE_ENV = 'production';

      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(logger.level).toBe('info');
    });

    it('should default to debug level when NODE_ENV is not set', async () => {
      delete process.env.NODE_ENV;

      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(logger.level).toBe('debug');
    });
  });

  describe('Logger Methods', () => {
    it('should log error messages', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      // Should not throw
      expect(() => logger.error('Test error message')).not.toThrow();
    });

    it('should log warn messages', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(() => logger.warn('Test warn message')).not.toThrow();
    });

    it('should log info messages', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(() => logger.info('Test info message')).not.toThrow();
    });

    it('should log http messages', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(() => logger.http('Test http message')).not.toThrow();
    });

    it('should log debug messages in development', async () => {
      process.env.NODE_ENV = 'development';

      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(() => logger.debug('Test debug message')).not.toThrow();
    });

    it('should log messages with metadata', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(() => {
        logger.info('Test message with metadata', {
          userId: '123',
          action: 'login',
        });
      }).not.toThrow();
    });

    it('should log error objects with stack traces', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      const error = new Error('Test error');

      expect(() => logger.error('Error occurred', { error })).not.toThrow();
    });
  });

  describe('Log Files', () => {
    it('should create error.log file', async () => {
      const testLogDir = path.join(process.cwd(), 'logs', 'back-end-test-error');
      process.env.LOG_DIR = testLogDir;

      if (fs.existsSync(testLogDir)) {
        fs.rmSync(testLogDir, { recursive: true, force: true });
      }

      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      // Log an error to create the file
      logger.error('Test error for file creation');

      // Give winston time to write the file
      await new Promise(resolve => setTimeout(resolve, 100));

      const errorLogPath = path.join(testLogDir, 'error.log');
      expect(fs.existsSync(errorLogPath)).toBe(true);

      // Cleanup
      fs.rmSync(testLogDir, { recursive: true, force: true });
    });

    it('should create combined.log file', async () => {
      const testLogDir = path.join(process.cwd(), 'logs', 'back-end-test-combined');
      process.env.LOG_DIR = testLogDir;

      if (fs.existsSync(testLogDir)) {
        fs.rmSync(testLogDir, { recursive: true, force: true });
      }

      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      logger.info('Test info for file creation');

      await new Promise(resolve => setTimeout(resolve, 100));

      const combinedLogPath = path.join(testLogDir, 'combined.log');
      expect(fs.existsSync(combinedLogPath)).toBe(true);

      // Cleanup
      fs.rmSync(testLogDir, { recursive: true, force: true });
    });

    it('should create http.log file', async () => {
      const testLogDir = path.join(process.cwd(), 'logs', 'back-end-test-http');
      process.env.LOG_DIR = testLogDir;

      if (fs.existsSync(testLogDir)) {
        fs.rmSync(testLogDir, { recursive: true, force: true });
      }

      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      logger.http('Test http for file creation');

      await new Promise(resolve => setTimeout(resolve, 100));

      const httpLogPath = path.join(testLogDir, 'http.log');
      expect(fs.existsSync(httpLogPath)).toBe(true);

      // Cleanup
      fs.rmSync(testLogDir, { recursive: true, force: true });
    });
  });

  describe('Morgan Stream', () => {
    it('should export morganStream with write method', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      
      expect(loggerModule.morganStream).toBeDefined();
      expect(typeof loggerModule.morganStream.write).toBe('function');
    });

    it('should trim message and call logger.http', async () => {
      const testLogDir = path.join(process.cwd(), 'logs', 'back-end-test-morgan');
      process.env.LOG_DIR = testLogDir;

      if (fs.existsSync(testLogDir)) {
        fs.rmSync(testLogDir, { recursive: true, force: true });
      }

      const loggerModule = await import('../../config/logger.config.js');
      
      // Should not throw
      expect(() => {
        loggerModule.morganStream.write('  test message  \n');
      }).not.toThrow();

      // Cleanup
      fs.rmSync(testLogDir, { recursive: true, force: true });
    });
  });

  describe('Logger Configuration', () => {
    it('should have exitOnError set to false', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(logger.exitOnError).toBe(false);
    });

    it('should have custom log levels defined', async () => {
      const loggerModule = await import('../../config/logger.config.js');
      const logger = loggerModule.default;

      expect(logger.levels).toEqual({
        error: 0,
        warn: 1,
        info: 2,
        http: 3,
        debug: 4,
      });
    });
  });
});