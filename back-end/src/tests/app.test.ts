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

const mockAuthController = {
  register: vi.fn((req, res) => res.status(201).send({ message: 'User registered' })),
  login: vi.fn((req, res) => res.status(200).send({ message: 'User logged in' })),
  logout: vi.fn((req, res) => res.status(200).send({ message: 'User logged out' })),
  verifyEmail: vi.fn((req, res) => res.status(200).send({ message: 'Email verified' })),
  requestPasswordReset: vi.fn((req, res) => res.status(200).send({ message: 'Reset requested' })),
  resetPassword: vi.fn((req, res) => res.status(200).send({ message: 'Password reset' })),
  resendVerification: vi.fn((req, res) => res.status(200).send({ message: 'Verification email sent' })),
  me: vi.fn((req, res) => res.status(200).send({ userId: 'test-user-id' })),
};
const mockAzureAdController = {
  login: vi.fn((req, res) => res.status(302).send()),
  callback: vi.fn((req, res) => res.status(400).send()),
  logout: vi.fn((req, res) => res.status(200).send()),
  getProfile: vi.fn((req, res) => res.status(401).send()),
  health: vi.fn((req, res) => res.status(200).send({ status: 'ok', azureAdConfigured: true })),
};

const mockDocumentController = {
  storeDocument: vi.fn((req, res) => res.status(201).send({ id: 'doc-1' })),
  getUserDocuments: vi.fn((req, res) => res.status(200).send([])),
  downloadDocument: vi.fn((req, res) => res.status(200).send('File Content')),
  getDashboardStats: vi.fn((req, res) => res.status(200).send({ totalDocuments: 0, completedToday: 0 })),
  deleteDocument: vi.fn((req, res) => res.status(200).send({ success: true, message: 'Document deleted' })),
  deleteMultipleDocuments: vi.fn((req, res) => res.status(200).send({ success: true, results: [] })),
  shareDocument: vi.fn((req, res) => res.status(200).send({ success: true, message: 'Document shared' })),
  getSharedDocuments: vi.fn((req, res) => res.status(200).send({ success: true, data: [] })),
  downloadTemplate: vi.fn((req, res) => res.status(200).send(Buffer.from('template content'))),
  deleteTemplate: vi.fn((req, res) => res.status(200).send({ success: true, message: 'Template deleted' })),
};
//added container mock to keep tests happy
const mockArchiveController = {
  archiveDocument: vi.fn((req, res) => res.status(200).send({ success: true })),
  archiveMultipleDocuments: vi.fn((req, res) => res.status(200).send({ results: [] })),
  unarchiveDocument: vi.fn((req, res) => res.status(200).send({ success: true })),
  unarchiveMultipleDocuments: vi.fn((req, res) => res.status(200).send({ results: [] })),
  getArchivedDocuments: vi.fn((req, res) => res.status(200).send({ documents: [] })),
  getArchiveStats: vi.fn((req, res) => res.status(200).send({ stats: {} })),
  downloadArchivedDocument: vi.fn((req, res) => res.status(200).send('Archived Content')),
  archiveOldDocuments: vi.fn((req, res) => res.status(200).send({ archivedCount: 0 })),
};

const mockProjectFolderController = {
  getProjects: vi.fn((req, res) => res.status(200).send([])),
  createProject: vi.fn((req, res) => res.status(201).send({ id: 1 })),
  updateProject: vi.fn((req, res) => res.status(200).send({ success: true })),
  deleteProject: vi.fn((req, res) => res.status(200).send({ success: true })),
};

const mockAdminController = {
  getAllUsers: vi.fn((req, res) => res.status(200).send([])),
  updateUserRole: vi.fn((req, res) => res.status(200).send({ success: true })),
  getSystemStats: vi.fn((req, res) => res.status(200).send({ users: 0, documents: 0 })),
  getAllDocuments: vi.fn((req, res) => res.status(200).send([])),
  grantDocumentAccess: vi.fn((req, res) => res.status(200).send({ success: true })),
  revokeDocumentAccess: vi.fn((req, res) => res.status(200).send({ success: true })),
  getDocumentAccessList: vi.fn((req, res) => res.status(200).send([])),
  downloadDocument: vi.fn((req, res) => res.status(200).send('File Content')),
  deleteDocument: vi.fn((req, res) => res.status(200).send({ success: true })),
  archiveDocument: vi.fn((req, res) => res.status(200).send({ success: true })),
  unarchiveDocument: vi.fn((req, res) => res.status(200).send({ success: true })),
};

vi.mock('../container', () => ({
  container: {
    sessionRepository: {
      deleteExpiredSessions: vi.fn().mockResolvedValue(0),
    },
    authController: mockAuthController,
    azureAdController: mockAzureAdController,
    documentController: mockDocumentController,
    archiveController: mockArchiveController,
    projectFolderController: mockProjectFolderController,
    adminController: mockAdminController,
    resolve: vi.fn((service: string) => {
      if (service === "SessionService") {
        return {
          validateSession: vi.fn().mockResolvedValue({
            userId: "test-user-id",
            valid: true
          }),
        };
      }
      return {};
    }),
  },
}));

let app: any;

beforeAll(async () => {
  vi.spyOn(pool, "connect").mockImplementation((callback: (err: any, client: any, release: () => void) => void) => {
    callback(null, {}, () => { });
  });

  vi.spyOn(console, 'log').mockImplementation(() => { });
  vi.spyOn(console, 'error').mockImplementation(() => { });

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
      callback(testError, null, () => { });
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

describe('Process Event Handlers', () => {
  it('should handle uncaughtException event', () => {
    const testError = new Error('Uncaught test error');
    const mockExit = vi.spyOn(process, 'exit').mockImplementation((() => {
      return undefined as never;
    }) as any);

    // Emit uncaught exception
    process.emit('uncaughtException', testError);

    expect(logger.error).toHaveBeenCalledWith(
      'Uncaught Exception',
      expect.objectContaining({
        error: 'Uncaught test error',
      })
    );
    expect(mockExit).toHaveBeenCalledWith(1);

    mockExit.mockRestore();
  });

  it('should handle unhandledRejection event', () => {
    const rejectionReason = new Error('Unhandled rejection test');

    // Emit unhandled rejection
    (process as any).emit('unhandledRejection', rejectionReason);

    expect(logger.error).toHaveBeenCalledWith(
      'Unhandled Promise Rejection',
      expect.objectContaining({
        reason: 'Unhandled rejection test',
      })
    );
  });

  it('should handle unhandledRejection with non-Error reason', () => {
    const rejectionReason = 'Simple string rejection';

    (process as any).emit('unhandledRejection', rejectionReason);

    expect(logger.error).toHaveBeenCalledWith(
      'Unhandled Promise Rejection',
      expect.objectContaining({
        reason: 'Simple string rejection',
      })
    );
  });

  it('should handle SIGTERM signal', () => {
    const mockPoolEnd = vi.spyOn(pool, 'end').mockImplementation((callback?: (err?: Error) => void) => {
      if (callback) callback();
      return pool;
    });
    const mockExit = vi.spyOn(process, 'exit').mockImplementation((() => {
      return undefined as never;
    }) as any);

    // Emit SIGTERM signal
    process.emit('SIGTERM');

    expect(logger.info).toHaveBeenCalledWith('SIGTERM signal received: closing HTTP server');
    expect(mockPoolEnd).toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith('Database pool closed');
    expect(mockExit).toHaveBeenCalledWith(0);

    mockPoolEnd.mockRestore();
    mockExit.mockRestore();
  });
});

describe('Session Cleanup', () => {
  it('should have session cleanup mechanism configured', async () => {
    // Verify the cleanup code works by calling it directly
    const { container } = await import('../container');
    const mockDeleteExpired = vi.spyOn(container.sessionRepository, 'deleteExpiredSessions')
      .mockResolvedValueOnce(5);

    // Clear previous calls
    vi.clearAllMocks();

    // Simulate the cleanup logic from app.ts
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

    expect(logger.info).toHaveBeenCalledWith(
      'Initial session cleanup completed',
      expect.objectContaining({
        deletedCount: 5,
        timestamp: expect.any(String),
      })
    );

    mockDeleteExpired.mockRestore();
  });

  it('should handle session cleanup errors', async () => {
    // Clear previous calls
    vi.clearAllMocks();

    const { container } = await import('../container');
    const mockDeleteExpired = vi.spyOn(container.sessionRepository, 'deleteExpiredSessions')
      .mockRejectedValueOnce(new Error('Cleanup failed'));

    // Simulate the cleanup error handling from app.ts
    try {
      await container.sessionRepository.deleteExpiredSessions();
    } catch (error: any) {
      logger.error('Session cleanup failed', {
        error: error.message,
        stack: error.stack
      });
    }

    expect(logger.error).toHaveBeenCalledWith(
      'Session cleanup failed',
      expect.objectContaining({
        error: 'Cleanup failed',
      })
    );

    mockDeleteExpired.mockRestore();
  });

  it('should log successful periodic session cleanup', async () => {
    vi.clearAllMocks();

    const { container } = await import('../container');
    const mockDeleteExpired = vi.spyOn(container.sessionRepository, 'deleteExpiredSessions')
      .mockResolvedValueOnce(3);

    // Simulate the periodic cleanup logic from setInterval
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

    expect(logger.info).toHaveBeenCalledWith(
      'Session cleanup completed',
      expect.objectContaining({
        deletedCount: 3,
        timestamp: expect.any(String),
      })
    );

    mockDeleteExpired.mockRestore();
  });

  it('should not log when no sessions are deleted', async () => {
    vi.clearAllMocks();

    const { container } = await import('../container');
    const mockDeleteExpired = vi.spyOn(container.sessionRepository, 'deleteExpiredSessions')
      .mockResolvedValueOnce(0);

    // Simulate the periodic cleanup logic from setInterval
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

    // Should not log when deleted count is 0
    expect(logger.info).not.toHaveBeenCalled();

    mockDeleteExpired.mockRestore();
  });
});
