import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock fetch globally
globalThis.fetch = vi.fn();

describe('Logger', () => {
  let logger: any;
  let consoleSpy: {
    debug: ReturnType<typeof vi.spyOn>;
    info: ReturnType<typeof vi.spyOn>;
    warn: ReturnType<typeof vi.spyOn>;
    error: ReturnType<typeof vi.spyOn>;
  };

  beforeEach(async () => {
    // Clear module cache and reset mocks
    vi.clearAllMocks();
    vi.resetModules();
    vi.useRealTimers();

    // Setup console spies
    consoleSpy = {
      debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
      info: vi.spyOn(console, 'info').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
      error: vi.spyOn(console, 'error').mockImplementation(() => {})
    };

    // Mock globalThis for browser APIs
    Object.defineProperty(globalThis, 'location', {
      value: { href: 'http://localhost:3000/test' },
      writable: true,
      configurable: true
    });

    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'test-agent' },
      writable: true,
      configurable: true
    });

    // Mock fetch
    (globalThis.fetch as any).mockResolvedValue({
      ok: true,
      json: async () => ({ success: true })
    });

    // Import logger after mocks are set up
    const loggerModule = await import('../../utils/logger');
    logger = loggerModule.default;
  });

  afterEach(() => {
    consoleSpy.debug.mockRestore();
    consoleSpy.info.mockRestore();
    consoleSpy.warn.mockRestore();
    consoleSpy.error.mockRestore();
    vi.restoreAllMocks();
  });

  describe('Log Levels', () => {
    it('should log debug messages', () => {
      logger.debug('Debug message', { context: 'test' });
      
      expect(consoleSpy.debug).toHaveBeenCalledWith(
        expect.stringContaining('[DEBUG]'),
        'Debug message',
        { context: 'test' }
      );
    });

    it('should log info messages', () => {
      logger.info('Info message');
      
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        'Info message'
      );
    });

    it('should log warn messages', () => {
      logger.warn('Warning message', { code: 'WARN001' });
      
      expect(consoleSpy.warn).toHaveBeenCalledWith(
        expect.stringContaining('[WARN]'),
        'Warning message',
        { code: 'WARN001' }
      );
    });

    it('should log error messages', () => {
      const error = new Error('Test error');
      logger.error('Error occurred', error);
      
      expect(consoleSpy.error).toHaveBeenCalledWith(
        expect.stringContaining('[ERROR]'),
        'Error occurred',
        error
      );
    });

    it('should log with context object', () => {
      const context = { userId: 123, action: 'test' };
      logger.info('Action performed', context);
      
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        'Action performed',
        context
      );
    });

    it('should log with multiple arguments', () => {
      logger.debug('Multiple args', { a: 1 }, { b: 2 });
      
      expect(consoleSpy.debug).toHaveBeenCalledWith(
        expect.stringContaining('[DEBUG]'),
        'Multiple args',
        { a: 1 },
        { b: 2 }
      );
    });

    it('should handle Error objects in arguments', () => {
      const error = new Error('Test error');
      logger.error('Error message', error);
      
      expect(consoleSpy.error).toHaveBeenCalledWith(
        expect.stringContaining('[ERROR]'),
        'Error message',
        error
      );
    });
  });

  describe('Configuration Methods', () => {
    it('should change log level to error', () => {
      logger.setLevel('error');
      
      logger.debug('Should not appear');
      logger.info('Should not appear');
      logger.warn('Should not appear');
      logger.error('Should appear');
      
      expect(consoleSpy.debug).not.toHaveBeenCalled();
      expect(consoleSpy.info).not.toHaveBeenCalled();
      expect(consoleSpy.warn).not.toHaveBeenCalled();
      expect(consoleSpy.error).toHaveBeenCalled();
    });

    it('should change log level to warn', () => {
      logger.setLevel('warn');
      
      logger.debug('Should not appear');
      logger.info('Should not appear');
      logger.warn('Should appear');
      logger.error('Should appear');
      
      expect(consoleSpy.debug).not.toHaveBeenCalled();
      expect(consoleSpy.info).not.toHaveBeenCalled();
      expect(consoleSpy.warn).toHaveBeenCalled();
      expect(consoleSpy.error).toHaveBeenCalled();
    });

    it('should disable all console logging', () => {
      logger.disable();
      
      logger.debug('Should not appear');
      logger.info('Should not appear');
      logger.warn('Should not appear');
      logger.error('Should not appear');
      
      expect(consoleSpy.debug).not.toHaveBeenCalled();
      expect(consoleSpy.info).not.toHaveBeenCalled();
      expect(consoleSpy.warn).not.toHaveBeenCalled();
      expect(consoleSpy.error).not.toHaveBeenCalled();
    });

    it('should enable console logging after being disabled', () => {
      logger.disable();
      logger.info('Should not appear');
      expect(consoleSpy.info).not.toHaveBeenCalled();
      
      logger.enable();
      logger.info('Should appear');
      expect(consoleSpy.info).toHaveBeenCalled();
    });
  });

  describe('Timestamp Formatting', () => {
    it('should include ISO timestamp in log prefix', () => {
      logger.info('Test message');
      
      const call = consoleSpy.info.mock.calls[0];
      const prefix = call[0];
      
      // Check for ISO 8601 format
      expect(prefix).toMatch(/\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] \[INFO\]/);
    });

    it('should include correct log level in prefix', () => {
      logger.debug('Debug');
      logger.info('Info');
      logger.warn('Warn');
      logger.error('Error');
      
      expect(consoleSpy.debug.mock.calls[0][0]).toContain('[DEBUG]');
      expect(consoleSpy.info.mock.calls[0][0]).toContain('[INFO]');
      expect(consoleSpy.warn.mock.calls[0][0]).toContain('[WARN]');
      expect(consoleSpy.error.mock.calls[0][0]).toContain('[ERROR]');
    });
  });

  describe('Edge Cases', () => {
    it('should handle logging with no arguments', () => {
      logger.info('Message only');
      
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        'Message only'
      );
    });

    it('should handle undefined context', () => {
      logger.info('Message', undefined);
      
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        'Message',
        undefined
      );
    });

    it('should handle null context', () => {
      logger.info('Message', null);
      
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        'Message',
        null
      );
    });

    it('should handle empty string message', () => {
      logger.info('');
      
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        ''
      );
    });

    it('should handle complex nested context objects', () => {
      const complexContext = {
        user: { id: 123, name: 'Test' },
        metadata: { timestamp: Date.now(), nested: { deep: true } }
      };
      
      logger.info('Complex context', complexContext);
      
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        'Complex context',
        complexContext
      );
    });

    it('should handle array context', () => {
      logger.info('Array context', [1, 2, 3]);
      
      expect(consoleSpy.info).toHaveBeenCalledWith(
        expect.stringContaining('[INFO]'),
        'Array context',
        [1, 2, 3]
      );
    });
  });

  describe('shouldLog method behavior', () => {
    it('should respect log level hierarchy for debug', () => {
      logger.setLevel('debug');
      
      logger.debug('Debug');
      logger.info('Info');
      logger.warn('Warn');
      logger.error('Error');
      
      expect(consoleSpy.debug).toHaveBeenCalled();
      expect(consoleSpy.info).toHaveBeenCalled();
      expect(consoleSpy.warn).toHaveBeenCalled();
      expect(consoleSpy.error).toHaveBeenCalled();
    });

    it('should respect log level hierarchy for info', () => {
      logger.setLevel('info');
      
      logger.debug('Debug');
      logger.info('Info');
      logger.warn('Warn');
      logger.error('Error');
      
      expect(consoleSpy.debug).not.toHaveBeenCalled();
      expect(consoleSpy.info).toHaveBeenCalled();
      expect(consoleSpy.warn).toHaveBeenCalled();
      expect(consoleSpy.error).toHaveBeenCalled();
    });
    
    it('should filter based on production log level', () => {
      logger.setLevel('error');
      
      logger.debug('Should not appear');
      logger.info('Should not appear');
      logger.warn('Should not appear');
      logger.error('Should appear');
      
      expect(consoleSpy.debug).not.toHaveBeenCalled();
      expect(consoleSpy.info).not.toHaveBeenCalled();
      expect(consoleSpy.warn).not.toHaveBeenCalled();
      expect(consoleSpy.error).toHaveBeenCalled();
    });
  });
  
  describe('Error handling', () => {
    it('should handle Error instance in args', () => {
      const error = new Error('Test error');
      error.stack = 'Stack trace here';
      
      logger.error('Error with stack', error);
      
      expect(consoleSpy.error).toHaveBeenCalledWith(
        expect.stringContaining('[ERROR]'),
        'Error with stack',
        error
      );
    });
    
    it('should handle nested error objects', () => {
      const nestedError = {
        error: new Error('Nested'),
        context: { id: 123 }
      };
      
      logger.error('Nested error', nestedError);
      
      expect(consoleSpy.error).toHaveBeenCalled();
    });
  });
});

