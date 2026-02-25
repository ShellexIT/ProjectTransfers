import { vi, beforeEach, describe, test, expect } from 'vitest';
import request from 'supertest';
import express, { Express } from 'express';

// Mock the controller
vi.mock('../../controllers/clientLogController.js', () => ({
  clientLogController: {
    logFromClient: vi.fn((req, res) => {
      res.status(200).json({ success: true, message: 'Log received' });
    }),
    batchLogFromClient: vi.fn((req, res) => {
      res.status(200).json({ success: true, message: 'Batch received' });
    })
  }
}));

import clientLogRoutes from '../../routes/clientLogRoutes.js';
import { clientLogController } from '../../controllers/clientLogController.js';

describe('clientLogRoutes', () => {
  let app: Express;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/api/client-logs', clientLogRoutes);
    vi.clearAllMocks();
  });

  describe('POST /api/client-logs/log', () => {
    test('should call clientLogController.logFromClient', async () => {
      const payload = {
        level: 'info',
        message: 'Test log',
        metadata: {
          url: 'http://localhost:3000',
          userAgent: 'test-agent',
          timestamp: '2024-01-01T00:00:00.000Z'
        }
      };

      const response = await request(app)
        .post('/api/client-logs/log')
        .send(payload)
        .expect(200);

      expect(clientLogController.logFromClient).toHaveBeenCalledTimes(1);
      expect(response.body).toEqual({
        success: true,
        message: 'Log received'
      });
    });

    test('should handle log with context', async () => {
      const payload = {
        level: 'debug',
        message: 'Debug log',
        context: { userId: 123, action: 'click' },
        metadata: {
          url: 'http://localhost:3000',
          userAgent: 'test-agent',
          timestamp: '2024-01-01T00:00:00.000Z'
        }
      };

      await request(app)
        .post('/api/client-logs/log')
        .send(payload)
        .expect(200);

      expect(clientLogController.logFromClient).toHaveBeenCalled();
    });

    test('should handle log with error', async () => {
      const payload = {
        level: 'error',
        message: 'Error occurred',
        error: {
          message: 'Something went wrong',
          name: 'Error',
          stack: 'Error stack'
        },
        metadata: {
          url: 'http://localhost:3000',
          userAgent: 'test-agent',
          timestamp: '2024-01-01T00:00:00.000Z'
        }
      };

      await request(app)
        .post('/api/client-logs/log')
        .send(payload)
        .expect(200);

      expect(clientLogController.logFromClient).toHaveBeenCalled();
    });
  });

  describe('POST /api/client-logs/batch', () => {
    test('should call clientLogController.batchLogFromClient', async () => {
      const payload = {
        logs: [
          {
            level: 'info',
            message: 'First log',
            metadata: {
              url: 'http://localhost:3000',
              userAgent: 'test-agent',
              timestamp: '2024-01-01T00:00:00.000Z'
            }
          },
          {
            level: 'warn',
            message: 'Second log',
            metadata: {
              url: 'http://localhost:3000',
              userAgent: 'test-agent',
              timestamp: '2024-01-01T00:00:01.000Z'
            }
          }
        ]
      };

      const response = await request(app)
        .post('/api/client-logs/batch')
        .send(payload)
        .expect(200);

      expect(clientLogController.batchLogFromClient).toHaveBeenCalledTimes(1);
      expect(response.body).toEqual({
        success: true,
        message: 'Batch received'
      });
    });

    test('should handle empty batch', async () => {
      const payload = {
        logs: []
      };

      await request(app)
        .post('/api/client-logs/batch')
        .send(payload)
        .expect(200);

      expect(clientLogController.batchLogFromClient).toHaveBeenCalled();
    });

    test('should handle large batch', async () => {
      const logs = Array.from({ length: 50 }, (_, i) => ({
        level: 'debug' as const,
        message: `Log ${i}`,
        metadata: {
          url: 'http://localhost:3000',
          userAgent: 'test-agent',
          timestamp: new Date().toISOString()
        }
      }));

      const payload = { logs };

      await request(app)
        .post('/api/client-logs/batch')
        .send(payload)
        .expect(200);

      expect(clientLogController.batchLogFromClient).toHaveBeenCalled();
    });

    test('should handle batch with mixed log levels', async () => {
      const payload = {
        logs: [
          {
            level: 'debug',
            message: 'Debug',
            metadata: { url: 'http://test', userAgent: 'test', timestamp: '2024-01-01T00:00:00.000Z' }
          },
          {
            level: 'info',
            message: 'Info',
            metadata: { url: 'http://test', userAgent: 'test', timestamp: '2024-01-01T00:00:01.000Z' }
          },
          {
            level: 'warn',
            message: 'Warn',
            metadata: { url: 'http://test', userAgent: 'test', timestamp: '2024-01-01T00:00:02.000Z' }
          },
          {
            level: 'error',
            message: 'Error',
            error: { message: 'Error', name: 'Error' },
            metadata: { url: 'http://test', userAgent: 'test', timestamp: '2024-01-01T00:00:03.000Z' }
          }
        ]
      };

      await request(app)
        .post('/api/client-logs/batch')
        .send(payload)
        .expect(200);

      expect(clientLogController.batchLogFromClient).toHaveBeenCalled();
    });

    test('should handle batch with context and errors', async () => {
      const payload = {
        logs: [
          {
            level: 'error',
            message: 'Error with context',
            context: { userId: 456, page: 'dashboard' },
            error: {
              message: 'Network error',
              name: 'NetworkError',
              stack: 'Error stack trace'
            },
            metadata: {
              url: 'http://localhost:3000/dashboard',
              userAgent: 'Mozilla/5.0',
              timestamp: '2024-01-01T00:00:00.000Z'
            }
          }
        ]
      };

      await request(app)
        .post('/api/client-logs/batch')
        .send(payload)
        .expect(200);

      expect(clientLogController.batchLogFromClient).toHaveBeenCalled();
    });
  });

  describe('Route Configuration', () => {
    test('should reject GET requests to /log', async () => {
      await request(app)
        .get('/api/client-logs/log')
        .expect(404);
    });

    test('should reject GET requests to /batch', async () => {
      await request(app)
        .get('/api/client-logs/batch')
        .expect(404);
    });

    test('should reject PUT requests', async () => {
      await request(app)
        .put('/api/client-logs/log')
        .expect(404);
    });

    test('should reject DELETE requests', async () => {
      await request(app)
        .delete('/api/client-logs/batch')
        .expect(404);
    });
  });

  describe('Request Body Handling', () => {
    test('should handle malformed JSON', async () => {
      await request(app)
        .post('/api/client-logs/log')
        .set('Content-Type', 'application/json')
        .send('{ invalid json }')
        .expect(400);
    });

    test('should handle missing Content-Type', async () => {
      await request(app)
        .post('/api/client-logs/log')
        .send({
          level: 'info',
          message: 'Test',
          metadata: { url: 'test', userAgent: 'test', timestamp: '2024-01-01T00:00:00.000Z' }
        })
        .expect(200);
    });
  });
});
