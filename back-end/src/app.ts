import express, { Application } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import routes from './routes/index';
import { errorMiddleware } from './middlewares/errorMiddleware';
import pool from './config/db';
import { sessionCookieMiddleware } from './middlewares/sessionMiddleware';
import cookieParser from 'cookie-parser';
import logger, { morganStream } from './config/logger.config';
import { requestMonitoringMiddleware, logApplicationEvent } from './middlewares/monitoringMiddleware';

const app: Application = express();

app.disable('x-powered-by');

// CORS configuration - Allow all origins for development
app.use(cors({
  origin: true, // Allow all origins
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  exposedHeaders: ["Content-Length", "Content-Type"],
}));

app.use(morgan(
  ':method :url :status :res[content-length] - :response-time ms',
  { stream: morganStream }
));

app.use(express.json());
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
export function listen(PORT: string | number, arg1: () => void) {
  throw new Error('Function not implemented.');
}