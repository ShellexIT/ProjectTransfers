import { Pool, QueryResult, QueryResultRow } from 'pg';
import { logDatabaseQuery } from '../middlewares/monitoringMiddleware';
import logger from './logger.config';


export class DatabaseLogger {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

 
  async query<T extends QueryResultRow = any>(
    text: string,
    params?: any[]
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();
    
    try {
      const result = await this.pool.query<T>(text, params);
      const duration = Date.now() - startTime;

      logDatabaseQuery(text, params, duration);

      return result;
    } catch (error: any) {
      const duration = Date.now() - startTime;
      
      logger.error('Database query failed', {
        query: text.substring(0, 500),
        params: params?.length,
        duration: `${duration}ms`,
        error: error.message,
        stack: error.stack,
      });

      throw error;
    }
  }

  
  async getClient() {
    const client = await this.pool.connect();
    const originalQuery = client.query.bind(client);

    client.query = async (text: any, params?: any) => {
      const startTime = Date.now();

      try {
        const result = await originalQuery(text, params);
        const duration = Date.now() - startTime;

        logDatabaseQuery(
          typeof text === 'string' ? text : text.text,
          params,
          duration
        );

        return result;
      } catch (error: any) {
        const duration = Date.now() - startTime;

        logger.error('Database query failed (client)', {
          query: typeof text === 'string' ? text.substring(0, 500) : text.text?.substring(0, 500),
          params: params?.length,
          duration: `${duration}ms`,
          error: error.message,
        });

        throw error;
      }
    };

    return client;
  }

 
  async transaction<T>(callback: (client: any) => Promise<T>): Promise<T> {
    const client = await this.getClient();

    try {
      await client.query('BEGIN');
      logger.debug('Transaction started');

      const result = await callback(client);

      await client.query('COMMIT');
      logger.debug('Transaction committed');

      return result;
    } catch (error: any) {
      await client.query('ROLLBACK');
      logger.warn('Transaction rolled back', {
        error: error.message,
      });

      throw error;
    } finally {
      client.release();
    }
  }

  
  async end(): Promise<void> {
    await this.pool.end();
    logger.info('Database pool closed');
  }
}

