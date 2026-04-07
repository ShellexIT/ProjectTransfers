import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import routes from './routes/index';
import { errorMiddleware } from './middlewares/errorMiddleware';
import pool from './config/db';
import { sessionCookieMiddleware } from './middlewares/sessionMiddleware';
import cookieParser from 'cookie-parser';
import logger, { morganStream } from './config/logger.config';
import { requestMonitoringMiddleware, logApplicationEvent } from './middlewares/monitoringMiddleware';
import { container } from './container';

const app: Application = express();

// Use Helmet to set security-related HTTP headers
app.use(helmet());

// Necessary for some security features when behind a reverse proxy (VPS)
app.set('trust proxy', 1);

app.disable('x-powered-by');

// CORS configuration - Restrict to known origins for security
const allowedOrigins = (process.env.APP_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (allowedOrigins.length === 0) {
  logger.warn('APP_ORIGINS is empty; no explicit CORS origins configured');
}

app.use(cors({
  origin: (origin, callback) => {
    // allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) === -1) {
      const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
      return callback(new Error(msg), false);
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  exposedHeaders: ["Content-Length", "Content-Type"],
}));

app.use(morgan(
  ':method :url :status :res[content-length] - :response-time ms',
  { stream: morganStream }
));

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

app.use(requestMonitoringMiddleware);

app.use(sessionCookieMiddleware);

pool.connect((err, client, release) => {
  if (err) {
    logger.error('Database connection failed', {
      error: err.message,
      stack: err.stack,
    });
  } else {
    logger.info('Database connected successfully', {
      database: process.env.DATABASE_URL?.split('@')[1]?.split('/')[0] || 'unknown',
    });
  }
  release();
});

logApplicationEvent('Application starting', 'info', {
  nodeEnv: process.env.NODE_ENV,
  port: process.env.PORT,
});

// SESSION CLEANUP SCHEDULER
// Automatically clean up expired sessions every hour
const SESSION_CLEANUP_INTERVAL = 60 * 60 * 1000; // 1 hour in milliseconds

setInterval(async () => {
  try {
    const deleted = await container.sessionRepository.deleteExpiredSessions();
    if (deleted > 0) {
      logger.info('Session cleanup completed', {
        deletedCount: deleted,
        timestamp: new Date().toISOString()
      });
    }
  } catch (error: any) {
    logger.error('Session cleanup failed', {
      error: error.message,
      stack: error.stack
    });
  }
}, SESSION_CLEANUP_INTERVAL);

// Reverted, maintainability issue with async IIFE
(async () => {
  try {
    const deleted = await container.sessionRepository.deleteExpiredSessions();
    logger.info('Initial session cleanup completed', {
      deletedCount: deleted,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    logger.error('Initial session cleanup failed', {
      error: error.message,
      stack: error.stack
    });
  }
})();

app.use('/api', routes);

app.get('/health', (req, res) => {
  const healthData = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    memory: {
      used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
      unit: 'MB',
    },
  };

  logger.debug('Health check performed', healthData);
  res.status(200).json(healthData);
});


app.use(errorMiddleware);


process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});

process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled Promise Rejection', {
    reason: reason?.message || reason,
    stack: reason?.stack,
  });
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  pool.end(() => {
    logger.info('Database pool closed');
    process.exit(0);
  });
});

export default app;