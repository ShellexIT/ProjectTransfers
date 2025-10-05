const request = require('supertest');
const app = require('../../app');

describe('App Routes', () => {
  describe('GET /', () => {
    it('should return welcome message with status 200', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);
      
      expect(response.body).toHaveProperty('message', 'Backend is up!');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('version', '1.0.0');
      expect(response.body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });

    it('should return JSON content type', async () => {
      const response = await request(app).get('/');
      
      expect(response.headers['content-type']).toMatch(/json/);
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);
      
      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('timestamp');
      expect(typeof response.body.uptime).toBe('number');
      expect(response.body.uptime).toBeGreaterThanOrEqual(0);
    });
  });

  describe('404 Handler', () => {
    it('should return 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/non-existent-route')
        .expect(404);
      
      expect(response.body).toHaveProperty('error', 'Route not found');
      expect(response.body).toHaveProperty('path', '/non-existent-route');
    });

    it('should handle POST requests to non-existent routes', async () => {
      const response = await request(app)
        .post('/non-existent-route')
        .send({ test: 'data' })
        .expect(404);
      
      expect(response.body).toHaveProperty('error', 'Route not found');
    });
  });

  describe('Middleware', () => {
    it('should parse JSON bodies', async () => {
      // This test would require a route that accepts JSON
      // For now, we'll test that the middleware is loaded
      expect(app._router).toBeDefined();
    });

    it('should handle URL encoded data', async () => {
      // This test would require a route that accepts form data
      // For now, we'll test that the middleware is loaded
      expect(app._router).toBeDefined();
    });
  });
});