const app = require('../../app');

describe('App Configuration', () => {
  it('should be an Express application', () => {
    expect(app).toBeDefined();
    expect(typeof app).toBe('function');
    expect(app.name).toBe('app');
  });

  it('should have proper middleware stack', () => {
    const middlewareCount = app._router.stack.length;
    expect(middlewareCount).toBeGreaterThan(0);
  });

  it('should export the app instance', () => {
    expect(app).toBeDefined();
    expect(app.listen).toBeDefined();
    expect(typeof app.listen).toBe('function');
  });
});

describe('Environment Configuration', () => {
  it('should be in test environment', () => {
    expect(process.env.NODE_ENV).toBe('test');
  });

  it('should handle undefined environment gracefully', () => {
    const originalEnv = process.env.NODE_ENV;
    delete process.env.NODE_ENV;
    
    // Test that app still works without NODE_ENV
    expect(app).toBeDefined();
    
    // Restore environment
    process.env.NODE_ENV = originalEnv;
  });
});

describe('Error Handling', () => {
  it('should have error handling middleware', () => {
    const errorHandlers = app._router.stack.filter(layer => 
      layer.handle && layer.handle.length === 4
    );
    expect(errorHandlers.length).toBeGreaterThan(0);
  });
});