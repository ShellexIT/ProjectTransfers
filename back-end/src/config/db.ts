import pkg from 'pg';
import dotenv from 'dotenv';
import logger from './logger.config';
import { DatabaseLogger } from './db.logger';

dotenv.config();

const { Pool } = pkg; 

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 20, 
  idleTimeoutMillis: 30000, 
  connectionTimeoutMillis: 2000, 
  allowExitOnIdle: false, 
});

pool.on('connect', () => {
  logger.info('Database pool: Client connected');
});

pool.on('acquire', () => {
  logger.debug('Database pool: Client acquired from pool');
});

pool.on('remove', () => {
  logger.debug('Database pool: Client removed from pool');
});

pool.on('error', (err) => {
  const dbErr = err as NodeJS.ErrnoException;
  logger.error('Unexpected error on idle database client', {
    error: dbErr.message,
    stack: dbErr.stack,
    code: dbErr.code,
  });
  
});

pool.connect((err, client, release) => {
  if (err) {
    logger.error('Database initial connection failed', {
      error: err.message,
      stack: err.stack,
    });
  } else {
    logger.info('Database initial connection successful', {
      database: process.env.DATABASE_URL?.split('@')[1]?.split('/')[0] || 'unknown',
    });
  }
  if (client) {
    release();
  }
});

export default pool;

export const db = new DatabaseLogger(pool);