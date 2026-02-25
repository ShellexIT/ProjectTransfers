import { vi, beforeEach, describe, test, expect } from 'vitest';

// Mock logger before importing controller
vi.mock('../../config/logger.config.js', () => ({
  default: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn()
  }
}));

import { createRequest, createResponse } from 'node-mocks-http';
import { ClientLogController } from '../../controllers/clientLogController.js';
import logger from '../../config/logger.config.js';

describe('ClientLogController', () => {
  let clientLogController: ClientLogController;

  beforeEach(() => {
    clientLogController = new ClientLogController();
    vi.clearAllMocks();
  });

  describe('logFromClient', () => {
    test('should log debug level message', async () => {
      const req = createRequest({
        body: {
          level: 'debug',
          message: 'Debug message from client',
          context: { action: 'click' },
          metadata: {
            url: 'http://localhost:3000/dashboard',
            userAgent: 'Mozilla/5.0',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        },
        session: {
          user: { id: 123 }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(200);
      expect(logger.debug).toHaveBeenCalledWith(
        '[CLIENT] Debug message from client',
        expect.objectContaining({
          source: 'client',
          userId: 123,
          url: 'http://localhost:3000/dashboard',
          userAgent: 'Mozilla/5.0',
          context: { action: 'click' }
        })
      );
    });

    test('should log info level message', async () => {
      const req = createRequest({
        body: {
          level: 'info',
          message: 'Info message',
          metadata: {
            url: 'http://localhost:3000',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(200);
      expect(logger.info).toHaveBeenCalledWith(
        '[CLIENT] Info message',
        expect.objectContaining({
          source: 'client',
          userId: 'anonymous'
        })
      );
    });

    test('should log warn level message', async () => {
      const req = createRequest({
        body: {
          level: 'warn',
          message: 'Warning from client',
          metadata: {
            url: 'http://localhost:3000',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(200);
      expect(logger.warn).toHaveBeenCalledWith(
        '[CLIENT] Warning from client',
        expect.any(Object)
      );
    });

    test('should log error level message with error details', async () => {
      const req = createRequest({
        body: {
          level: 'error',
          message: 'Error from client',
          error: {
            message: 'Something went wrong',
            name: 'TypeError',
            stack: 'Error stack trace'
          },
          metadata: {
            url: 'http://localhost:3000/error',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(200);
      expect(logger.error).toHaveBeenCalledWith(
        '[CLIENT] Error from client',
        expect.objectContaining({
          source: 'client',
          error: {
            message: 'Something went wrong',
            name: 'TypeError',
            stack: 'Error stack trace'
          }
        })
      );
    });

    test('should handle unknown log level as info', async () => {
      const req = createRequest({
        body: {
          level: 'unknown' as any,
          message: 'Unknown level',
          metadata: {
            url: 'http://localhost:3000',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(200);
      expect(logger.info).toHaveBeenCalledWith(
        '[CLIENT] Unknown level',
        expect.any(Object)
      );
    });

    test('should use userId from metadata if no session', async () => {
      const req = createRequest({
        body: {
          level: 'info',
          message: 'Message without session',
          metadata: {
            url: 'http://localhost:3000',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z',
            userId: 456
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(logger.info).toHaveBeenCalledWith(
        '[CLIENT] Message without session',
        expect.objectContaining({
          userId: 456
        })
      );
    });

    test('should use anonymous if no userId available', async () => {
      const req = createRequest({
        body: {
          level: 'info',
          message: 'Anonymous message',
          metadata: {
            url: 'http://localhost:3000',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(logger.info).toHaveBeenCalledWith(
        '[CLIENT] Anonymous message',
        expect.objectContaining({
          userId: 'anonymous'
        })
      );
    });

    test('should return 400 if level is missing', async () => {
      const req = createRequest({
        body: {
          message: 'Message without level',
          metadata: {
            url: 'http://localhost:3000',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(400);
      const data = res._getJSONData();
      expect(data).toEqual({
        success: false,
        message: 'Missing required fields: level, message, metadata'
      });
    });

    test('should return 400 if message is missing', async () => {
      const req = createRequest({
        body: {
          level: 'info',
          metadata: {
            url: 'http://localhost:3000',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(400);
    });

    test('should return 400 if metadata is missing', async () => {
      const req = createRequest({
        body: {
          level: 'info',
          message: 'Message without metadata'
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(400);
    });

    test('should return 500 if logger throws error', async () => {
      (logger.info as any).mockImplementation(() => {
        throw new Error('Logger error');
      });

      const req = createRequest({
        body: {
          level: 'info',
          message: 'Test message',
          metadata: {
            url: 'http://localhost:3000',
            userAgent: 'test-agent',
            timestamp: '2024-01-01T00:00:00.000Z'
          }
        }
      });
      const res = createResponse();

      await clientLogController.logFromClient(req, res);

      expect(res.statusCode).toBe(500);
      expect(res._getJSONData()).toEqual({
        success: false,
        message: 'Failed to process client log'
      });
    });
  });

  describe('batchLogFromClient', () => {
    test('should process multiple logs in batch', async () => {
      const req = createRequest({
        body: {
          logs: [
            {
              level: 'debug',
              message: 'Debug log',
              metadata: {
                url: 'http://localhost:3000',
                userAgent: 'test-agent',
                timestamp: '2024-01-01T00:00:00.000Z'
              }
            },
            {
              level: 'warn',
              message: 'Warning log',
              metadata: {
                url: 'http://localhost:3000',
                userAgent: 'test-agent',
                timestamp: '2024-01-01T00:00:01.000Z'
              }
            },
            {
              level: 'error',
              message: 'Error log',
              error: {
                message: 'Error details',
                name: 'Error'
              },
              metadata: {
                url: 'http://localhost:3000',
                userAgent: 'test-agent',
                timestamp: '2024-01-01T00:00:02.000Z'
              }
            }
          ]
        },
        session: {
          user: { id: 789 }
        }
      });
      const res = createResponse();

      await clientLogController.batchLogFromClient(req, res);

      expect(res.statusCode).toBe(200);
      expect(res._getJSONData()).toEqual({
        success: true,
        message: 'Processed 3 logs'
      });

      expect(logger.debug).toHaveBeenCalledTimes(1);
      expect(logger.warn).toHaveBeenCalledTimes(1);
      expect(logger.error).toHaveBeenCalledTimes(1);

      expect(logger.debug).toHaveBeenCalledWith(
        '[CLIENT] Debug log',
        expect.objectContaining({ userId: 789 })
      );
      expect(logger.warn).toHaveBeenCalledWith(
        '[CLIENT] Warning log',
        expect.any(Object)
      );
      expect(logger.error).toHaveBeenCalledWith(
        '[CLIENT] Error log',
        expect.objectContaining({
          error: expect.objectContaining({
            message: 'Error details'
          })
        })
      );
    });

    test('should return 400 if logs array is missing', async () => {
      const req = createRequest({
        body: {}
      });
      const res = createResponse();

      await clientLogController.batchLogFromClient(req, res);

      expect(res.statusCode).toBe(400);
      expect(res._getJSONData()).toEqual({
        success: false,
        message: 'Invalid batch logs payload'
      });
    });

    test('should return 400 if logs is not an array', async () => {
      const req = createRequest({
        body: {
          logs: 'not an array'
        }
      });
      const res = createResponse();

      await clientLogController.batchLogFromClient(req, res);

      expect(res.statusCode).toBe(400);
    });

    test('should return 400 if logs array is empty', async () => {
      const req = createRequest({
        body: {
          logs: []
        }
      });
      const res = createResponse();

      await clientLogController.batchLogFromClient(req, res);

      expect(res.statusCode).toBe(400);
    });

    test('should handle logs with context', async () => {
      const req = createRequest({
        body: {
          logs: [
            {
              level: 'info',
              message: 'Info with context',
              context: { action: 'submit', formId: 'form-123' },
              metadata: {
                url: 'http://localhost:3000',
                userAgent: 'test-agent',
                timestamp: '2024-01-01T00:00:00.000Z'
              }
            }
          ]
        }
      });
      const res = createResponse();

      await clientLogController.batchLogFromClient(req, res);

      expect(logger.info).toHaveBeenCalledWith(
        '[CLIENT] Info with context',
        expect.objectContaining({
          context: { action: 'submit', formId: 'form-123' }
        })
      );
    });

    test('should return 500 if processing throws error', async () => {
      // Override logger.debug to throw an error for this test  
      (logger.debug as any  ).mockImplementationOnce(() => {
        throw new Error('Processing error');
      });

      const req = createRequest({
        body: {
          logs: [
            {
              level: 'debug',
              message: 'Test',
              metadata: { url: 'http://test', userAgent: 'test', timestamp: '2024-01-01T00:00:00.000Z' }
            }
          ]
        }
      });
      const res = createResponse();

      await clientLogController.batchLogFromClient(req, res);

      expect(res.statusCode).toBe(500);
      expect(res._getJSONData()).toEqual({
        success: false,
        message: 'Failed to process batch logs'
      });
    });

    test('should handle logs with incomplete metadata gracefully', async () => {
      const req = createRequest({
        body: {
          logs: [
            {
              level: 'warn',
              message: 'Warning with minimal metadata',
              metadata: {
                // Missing some fields
                timestamp: '2024-01-01T00:00:00.000Z'
              }
            }
          ]
        }
      });
      const res = createResponse();

      await clientLogController.batchLogFromClient(req, res);

      expect(res.statusCode).toBe(200);
      expect(logger.warn).toHaveBeenCalledWith(
        '[CLIENT] Warning with minimal metadata',
        expect.objectContaining({
          url: undefined,
          userAgent: undefined
        })
      );
    });
  });
});
