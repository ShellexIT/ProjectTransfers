// Global test setup
// This file runs before all tests

// Set test environment
process.env.NODE_ENV = 'test';

// Global test utilities
global.testHelpers = {
  delay: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  
  // Mock common async operations
  mockAsyncSuccess: (data) => Promise.resolve(data),
  mockAsyncError: (error) => Promise.reject(error),
  
  // Common test data
  mockUser: {
    id: 1,
    name: 'Test User',
    email: 'test@example.com'
  },
  
  mockRequest: (overrides = {}) => ({
    body: {},
    params: {},
    query: {},
    headers: {},
    ...overrides
  }),
  
  mockResponse: () => {
    const res = {};
    res.status = vi.fn().mockReturnValue(res);
    res.json = vi.fn().mockReturnValue(res);
    res.send = vi.fn().mockReturnValue(res);
    res.cookie = vi.fn().mockReturnValue(res);
    res.clearCookie = vi.fn().mockReturnValue(res);
    return res;
  }
};

// Console spy for testing logs
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});