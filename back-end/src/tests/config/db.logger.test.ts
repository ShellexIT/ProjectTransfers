import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Pool, PoolClient, QueryResult } from 'pg';
import { DatabaseLogger } from '../../config/db.logger.js';
import logger from '../../config/logger.config.js';
import { logDatabaseQuery } from '../../middlewares/monitoringMiddleware.js';

// Mock logger
vi.mock('../../config/logger.config', () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    http: vi.fn(),
  },
}));

// Mock logDatabaseQuery
vi.mock('../../middlewares/monitoringMiddleware', () => ({
  logDatabaseQuery: vi.fn(),
  requestMonitoringMiddleware: vi.fn(),
  logApplicationEvent: vi.fn(),
  logAuthEvent: vi.fn(),
}));

describe('DatabaseLogger', () => {
  let mockPool: Pool;
  let mockClient: Partial<PoolClient>;
  let mockClientQuerySpy: any;
  let dbLogger: DatabaseLogger;

  beforeEach(() => {
    vi.clearAllMocks();

    // Create a spy for the client query
    mockClientQuerySpy = vi.fn();

    // Mock pool client
    mockClient = {
      query: mockClientQuerySpy,
      release: vi.fn(),
    };

    // Mock pool
    mockPool = {
      query: vi.fn(),
      connect: vi.fn().mockResolvedValue(mockClient),
      end: vi.fn().mockResolvedValue(undefined),
    } as any;

    dbLogger = new DatabaseLogger(mockPool);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create instance with pool', () => {
      expect(dbLogger).toBeInstanceOf(DatabaseLogger);
      expect(dbLogger).toBeDefined();
    });
  });

 

  describe('getClient method', () => {
    it('should return a client from the pool', async () => {
      const client = await dbLogger.getClient();

      expect(mockPool.connect).toHaveBeenCalled();
      expect(client).toBeDefined();
      expect(typeof client.query).toBe('function');
      expect(typeof client.release).toBe('function');
    });

    it('should wrap client query method to log queries', async () => {
      const mockResult: QueryResult = {
        rows: [{ id: 1 }],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      };

      mockClientQuerySpy.mockResolvedValue(mockResult);

      const client = await dbLogger.getClient();
      const result = await client.query('SELECT * FROM users', ['1']);

      expect(logDatabaseQuery).toHaveBeenCalledWith(
        'SELECT * FROM users',
        ['1'],
        expect.any(Number)
      );
      expect(result).toEqual(mockResult);
    });

    it('should handle string queries through wrapped client', async () => {
      const mockResult: QueryResult = {
        rows: [{ id: 1 }],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      };

      mockClientQuerySpy.mockResolvedValue(mockResult);

      const client = await dbLogger.getClient();
      await client.query('SELECT * FROM users');

      expect(logDatabaseQuery).toHaveBeenCalledWith(
        'SELECT * FROM users',
        undefined,
        expect.any(Number)
      );
    });

    it('should handle query config objects with text property', async () => {
      const mockResult: QueryResult = {
        rows: [{ id: 1 }],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      };

      mockClientQuerySpy.mockResolvedValue(mockResult);

      const client = await dbLogger.getClient();
      const queryConfig = { text: 'SELECT * FROM users WHERE id = $1', values: ['1'] };
      
      await client.query(queryConfig, ['1']);

      expect(logDatabaseQuery).toHaveBeenCalledWith(
        'SELECT * FROM users WHERE id = $1',
        ['1'],
        expect.any(Number)
      );
    });

    it('should handle client query errors and log them', async () => {
      const error = new Error('Client query failed');

      mockClientQuerySpy.mockRejectedValue(error);

      const client = await dbLogger.getClient();

      await expect(
        client.query('SELECT * FROM users')
      ).rejects.toThrow('Client query failed');

      expect(logger.error).toHaveBeenCalledWith(
        'Database query failed (client)',
        expect.objectContaining({
          query: 'SELECT * FROM users',
          error: 'Client query failed',
        })
      );
    });

    

    it('should preserve original client query functionality', async () => {
      const mockResult: QueryResult = {
        rows: [{ id: 1 }, { id: 2 }],
        command: 'SELECT',
        rowCount: 2,
        oid: 0,
        fields: [],
      };

      mockClientQuerySpy.mockResolvedValue(mockResult);

      const client = await dbLogger.getClient();
      const result = await client.query('SELECT * FROM users');

      expect(result.rows).toHaveLength(2);
      expect(mockClientQuerySpy).toHaveBeenCalled();
    });

    
  });

  describe('transaction method', () => {
    it('should execute transaction successfully', async () => {
      const mockResult: QueryResult = {
        rows: [],
        command: 'BEGIN',
        rowCount: 0,
        oid: 0,
        fields: [],
      };

      mockClientQuerySpy.mockResolvedValue(mockResult);

      const callback = vi.fn().mockResolvedValue({ success: true, inserted: 5 });

      const result = await dbLogger.transaction(callback);

      expect(mockClientQuerySpy).toHaveBeenNthCalledWith(1, 'BEGIN', undefined);
      expect(callback).toHaveBeenCalled();
      expect(mockClientQuerySpy).toHaveBeenNthCalledWith(2, 'COMMIT', undefined);
      expect(logger.debug).toHaveBeenCalledWith('Transaction started');
      expect(logger.debug).toHaveBeenCalledWith('Transaction committed');
      expect(mockClient.release).toHaveBeenCalled();
      expect(result).toEqual({ success: true, inserted: 5 });
    });

    it('should rollback transaction on callback error', async () => {
      const mockResult: QueryResult = {
        rows: [],
        command: 'BEGIN',
        rowCount: 0,
        oid: 0,
        fields: [],
      };

      mockClientQuerySpy.mockResolvedValue(mockResult);

      const error = new Error('Insert failed');
      const callback = vi.fn().mockRejectedValue(error);

      await expect(dbLogger.transaction(callback)).rejects.toThrow('Insert failed');

      expect(mockClientQuerySpy).toHaveBeenNthCalledWith(1, 'BEGIN', undefined);
      expect(mockClientQuerySpy).toHaveBeenNthCalledWith(2, 'ROLLBACK', undefined);
      expect(logger.warn).toHaveBeenCalledWith(
        'Transaction rolled back',
        expect.objectContaining({
          error: 'Insert failed',
        })
      );
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should release client even if commit fails', async () => {
      mockClientQuerySpy
        .mockResolvedValueOnce({ rows: [], command: 'BEGIN', rowCount: 0, oid: 0, fields: [] })
        .mockRejectedValueOnce(new Error('Commit failed'));

      const callback = vi.fn().mockResolvedValue('success');

      await expect(dbLogger.transaction(callback)).rejects.toThrow('Commit failed');

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should release client even if rollback fails', async () => {
      mockClientQuerySpy
        .mockResolvedValueOnce({ rows: [], command: 'BEGIN', rowCount: 0, oid: 0, fields: [] })
        .mockRejectedValueOnce(new Error('Rollback failed'));

      const callback = vi.fn().mockRejectedValue(new Error('Transaction error'));

      await expect(dbLogger.transaction(callback)).rejects.toThrow();

      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should execute multiple queries within transaction', async () => {
      const mockResult: QueryResult = {
        rows: [],
        command: 'INSERT',
        rowCount: 1,
        oid: 0,
        fields: [],
      };

      mockClientQuerySpy.mockResolvedValue(mockResult);

      const callback = async (client: any) => {
        await client.query('INSERT INTO users (name) VALUES ($1)', ['John']);
        await client.query('INSERT INTO users (name) VALUES ($1)', ['Jane']);
        return { inserted: 2 };
      };

      const result = await dbLogger.transaction(callback);

      expect(result).toEqual({ inserted: 2 });
      expect(mockClientQuerySpy).toHaveBeenNthCalledWith(1, 'BEGIN', undefined);
      expect(mockClientQuerySpy).toHaveBeenNthCalledWith(2, 'INSERT INTO users (name) VALUES ($1)', ['John']);
      expect(mockClientQuerySpy).toHaveBeenNthCalledWith(3, 'INSERT INTO users (name) VALUES ($1)', ['Jane']);
      expect(mockClientQuerySpy).toHaveBeenNthCalledWith(4, 'COMMIT', undefined);
    });

    it('should pass client with wrapped query to callback', async () => {
      mockClientQuerySpy.mockResolvedValue({
        rows: [],
        command: 'BEGIN',
        rowCount: 0,
        oid: 0,
        fields: [],
      });

      const callback = vi.fn().mockImplementation(async (client) => {
        expect(typeof client.query).toBe('function');
        expect(typeof client.release).toBe('function');
        return 'success';
      });

      await dbLogger.transaction(callback);

      expect(callback).toHaveBeenCalledWith(expect.any(Object));
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should log transaction lifecycle events', async () => {
      mockClientQuerySpy.mockResolvedValue({
        rows: [],
        command: 'BEGIN',
        rowCount: 0,
        oid: 0,
        fields: [],
      });

      const callback = vi.fn().mockResolvedValue('done');

      await dbLogger.transaction(callback);

      expect(logger.debug).toHaveBeenCalledWith('Transaction started');
      expect(logger.debug).toHaveBeenCalledWith('Transaction committed');
    });

    it('should handle async errors in callback', async () => {
      mockClientQuerySpy.mockResolvedValue({
        rows: [],
        command: 'BEGIN',
        rowCount: 0,
        oid: 0,
        fields: [],
      });

      const callback = async () => {
        await Promise.resolve();
        throw new Error('Async error in transaction');
      };

      await expect(dbLogger.transaction(callback)).rejects.toThrow('Async error in transaction');

      expect(logger.warn).toHaveBeenCalledWith(
        'Transaction rolled back',
        expect.objectContaining({
          error: 'Async error in transaction',
        })
      );
    });
  });

  describe('end method', () => {
    it('should end the pool and log', async () => {
      await dbLogger.end();

      expect(mockPool.end).toHaveBeenCalled();
      expect(logger.info).toHaveBeenCalledWith('Database pool closed');
    });

    it('should handle pool end errors', async () => {
      const error = new Error('Pool end failed');
      vi.mocked(mockPool.end).mockRejectedValue(error);

      await expect(dbLogger.end()).rejects.toThrow('Pool end failed');

      expect(mockPool.end).toHaveBeenCalled();
    });

    it('should call pool.end only once', async () => {
      await dbLogger.end();

      expect(mockPool.end).toHaveBeenCalledTimes(1);
    });
  });

 
});