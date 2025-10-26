import express, { Application } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import routes from './routes/index';
import { errorMiddleware } from './middlewares/errorMiddleware';
import pool from './config/db';
import { sessionCookieMiddleware } from './middlewares/sessionMiddleware';
import cookieParser from 'cookie-parser';





const app: Application = express();

app.disable('x-powered-by');

app.use(cors({
  origin: ["http://localhost:5173", "http://localhost:7000"],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(morgan('dev'));
app.use(express.json());
app.use(cookieParser());
app.use(sessionCookieMiddleware);

// Database connection
pool.connect((err, client, release) => {
  if (err) {
    console.error('Database connection failed:', err.stack);
  } else {
    console.log('Database connected successfully');
  }
  release();
});

// API Routes
app.use('/api', routes);

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});





// Error Handling
app.use(errorMiddleware);

export default app;
export function listen(PORT: string | number, arg1: () => void) {
  throw new Error('Function not implemented.');
}

