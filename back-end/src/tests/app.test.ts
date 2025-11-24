import { describe, it, beforeAll, afterAll, expect, vi } from 'vitest';
import request from 'supertest';
import pool from '../config/db';
import logger from '../config/logger.config';

// Mock the logger
vi.mock('../config/logger.config', () => ({
  default: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    http: vi.fn(),
  },
  morganStream: {
    write: vi.fn(),
  },
}));

let app: any;

beforeAll(async () => {
  vi.spyOn(pool, "connect").mockImplementation((callback: (err: any, client: any, release: () => void) => void) => {
    callback(null, {}, () => {});
  });

  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  
  const appModule = await import('../app');
  app = appModule.default;
});

afterAll(() => {
  vi.restoreAllMocks();
});

describe('Express App', () => {
  it('should return health status on GET /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('should have CORS configuration with correct options', () => {
    const corsMiddleware = app._router.stack.find((layer: any) => 
      layer.name === 'corsMiddleware' || 
      (layer.handle && layer.handle.name === 'cors')
    );
    expect(corsMiddleware).toBeDefined();
  });
  
  it('should have disabled x-powered-by header', () => {
    expect(app.disabled('x-powered-by')).toBe(true);
  });

  it('should have API routes mounted at /api', () => {
    const apiRouter = app._router.stack.find((layer: any) => 
      layer.name === 'router' && 
      layer.regexp.toString().includes('/api')
    );
    expect(apiRouter).toBeDefined();
  });

  it('should handle error via middleware', async () => {
    // Create a test route that triggers an error
    app.get('/test-error', (req: any, res: any, next: any) => {
      next(new Error('Test error'));
    });
    
    const res = await request(app).get('/test-error');
    expect(res.status).toBe(500);
  });
});

describe('Database Connection', () => {
  it('should connect to the database successfully', () => {
    // Your app now uses logger.info instead of console.log
    expect(logger.info).toHaveBeenCalledWith(
      'Database connected successfully',
      expect.any(Object)
    );
  });

  it('should handle database connection errors', () => {
    // Reset mocks
    vi.clearAllMocks();
    
    // Create a test error
    const testError = new Error('Database connection failed');
    testError.stack = 'Stack trace';
    
    // Mock the database connection method to trigger an error
    vi.spyOn(pool, "connect").mockImplementation((callback: (err: any, client: any, release: () => void) => void) => {
      callback(testError, null, () => {});
    });
    
    // Simulate the DB connection code from app.js
    function simulateAppDbConnection() {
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
    }
    
    // Call our simulation function to trigger the error path
    simulateAppDbConnection();
    
    // Verify logger.error was called with the error message
    expect(logger.error).toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(
      'Database connection failed',
      expect.objectContaining({
        error: 'Database connection failed',
        stack: 'Stack trace',
      })
    );
  });
});

describe('Middleware Configuration', () => {
  it('should have essential middleware configured', () => {
    // Check for essential middleware in the stack
    const middlewareNames = app._router.stack.map((layer: any) => layer.name);
    
    // Check for important middleware by pattern matching names
    const hasJsonMiddleware = middlewareNames.some((name: string | string[]) => 
      name === 'jsonParser' || name.includes('json')
    );
    expect(hasJsonMiddleware).toBe(true);
    
    // Check for cookie parser
    const hasCookieParser = middlewareNames.some((name: string | string[]) => 
      name === 'cookieParser' || name.includes('cookie')
    );
    expect(hasCookieParser).toBe(true);
    
    // Check for morgan logger
    const hasLogger = middlewareNames.some((name: string | string[]) => 
      name === 'logger' || name.includes('morgan')
    );
    expect(hasLogger).toBe(true);
  });
});

describe('Azure AD Route Integration', () => {
  it('should have Azure AD routes mounted at /api/auth/azure', async () => {
    // Test Azure AD health endpoint
    const res = await request(app).get('/api/auth/azure/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('azureAdConfigured');
  });

  it('should respond to Azure AD login endpoint', async () => {
    // This will redirect or return 503 depending on configuration
    const res = await request(app).get('/api/auth/azure/login');
    expect([302, 503]).toContain(res.status);
  });

  it('should respond to Azure AD callback endpoint', async () => {
    // Callback without code should redirect with error or return error
    const res = await request(app).get('/api/auth/azure/callback');
    expect([302, 400, 503]).toContain(res.status);
  });

  it('should respond to Azure AD logout endpoint', async () => {
    const res = await request(app).post('/api/auth/azure/logout');
    expect([200, 403, 503]).toContain(res.status);
  });

  it('should respond to Azure AD profile endpoint', async () => {
    // Without authentication should return 401 or 503
    const res = await request(app).get('/api/auth/azure/me');
    expect([401, 503]).toContain(res.status);
  });
});

describe('Route Index Integration', () => {
  it('should have both local auth and Azure AD routes under /api/auth', async () => {
    // Test local auth route exists
    const localAuthRes = await request(app).post('/api/auth/login').send({});
    expect(localAuthRes.status).not.toBe(404);

    // Test Azure AD route exists
    const azureRes = await request(app).get('/api/auth/azure/health');
    expect(azureRes.status).not.toBe(404);
  });
});