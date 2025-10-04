const request = require('supertest');

/**
 * Test utilities for API testing
 */
class TestUtils {
  /**
   * Create a test request with default headers
   * @param {Express} app - Express application
   * @param {string} method - HTTP method
   * @param {string} path - Request path
   * @returns {supertest.Test}
   */
  static createRequest(app, method, path) {
    return request(app)[method.toLowerCase()](path)
      .set('Content-Type', 'application/json')
      .set('Accept', 'application/json');
  }

  /**
   * Create authenticated request (for future auth implementation)
   * @param {Express} app - Express application
   * @param {string} method - HTTP method
   * @param {string} path - Request path
   * @param {string} token - Auth token
   * @returns {supertest.Test}
   */
  static createAuthenticatedRequest(app, method, path, token) {
    return this.createRequest(app, method, path)
      .set('Authorization', `Bearer ${token}`);
  }

  /**
   * Validate response structure
   * @param {Object} response - HTTP response
   * @param {Object} expectedStructure - Expected response structure
   */
  static validateResponseStructure(response, expectedStructure) {
    for (const [key, type] of Object.entries(expectedStructure)) {
      expect(response.body).toHaveProperty(key);
      if (type !== null) {
        expect(typeof response.body[key]).toBe(type);
      }
    }
  }

  /**
   * Validate timestamp format
   * @param {string} timestamp - ISO timestamp string
   */
  static validateTimestamp(timestamp) {
    expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    expect(new Date(timestamp).toString()).not.toBe('Invalid Date');
  }

  /**
   * Generate test data
   */
  static generateTestData() {
    return {
      user: {
        id: Math.floor(Math.random() * 1000),
        name: `Test User ${Math.random().toString(36).substring(7)}`,
        email: `test${Math.random().toString(36).substring(7)}@example.com`
      },
      document: {
        id: Math.floor(Math.random() * 1000),
        title: `Test Document ${Math.random().toString(36).substring(7)}`,
        content: 'Test content for document'
      }
    };
  }

  /**
   * Wait for async operations
   * @param {number} ms - Milliseconds to wait
   */
  static async delay(ms = 100) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Mock database operations
   */
  static mockDatabase() {
    return {
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findAll: jest.fn()
    };
  }

  /**
   * Mock external service calls
   */
  static mockExternalService() {
    return {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn()
    };
  }
}

module.exports = TestUtils;