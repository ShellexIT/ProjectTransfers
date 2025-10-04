const TestUtils = require('../helpers/testUtils');

describe('TestUtils', () => {
  describe('generateTestData', () => {
    it('should generate valid test data', () => {
      const testData = TestUtils.generateTestData();
      
      expect(testData).toHaveProperty('user');
      expect(testData).toHaveProperty('document');
      
      expect(testData.user).toHaveProperty('id');
      expect(testData.user).toHaveProperty('name');
      expect(testData.user).toHaveProperty('email');
      
      expect(typeof testData.user.id).toBe('number');
      expect(typeof testData.user.name).toBe('string');
      expect(testData.user.email).toMatch(/^test.*@example\.com$/);
    });

    it('should generate unique data on multiple calls', () => {
      const data1 = TestUtils.generateTestData();
      const data2 = TestUtils.generateTestData();
      
      expect(data1.user.id).not.toBe(data2.user.id);
      expect(data1.user.name).not.toBe(data2.user.name);
      expect(data1.user.email).not.toBe(data2.user.email);
    });
  });

  describe('validateTimestamp', () => {
    it('should validate correct ISO timestamps', () => {
      const timestamp = new Date().toISOString();
      expect(() => TestUtils.validateTimestamp(timestamp)).not.toThrow();
    });

    it('should reject invalid timestamps', () => {
      expect(() => TestUtils.validateTimestamp('invalid-date')).toThrow();
    });
  });

  describe('validateResponseStructure', () => {
    it('should validate correct response structure', () => {
      const response = {
        body: {
          message: 'test',
          count: 5,
          data: null
        }
      };
      
      const expectedStructure = {
        message: 'string',
        count: 'number',
        data: null
      };
      
      expect(() => TestUtils.validateResponseStructure(response, expectedStructure)).not.toThrow();
    });
  });

  describe('mockDatabase', () => {
    it('should create mock database with all methods', () => {
      const mockDb = TestUtils.mockDatabase();
      
      expect(mockDb).toHaveProperty('findById');
      expect(mockDb).toHaveProperty('create');
      expect(mockDb).toHaveProperty('update');
      expect(mockDb).toHaveProperty('delete');
      expect(mockDb).toHaveProperty('findAll');
      
      expect(jest.isMockFunction(mockDb.findById)).toBe(true);
      expect(jest.isMockFunction(mockDb.create)).toBe(true);
    });
  });

  describe('delay', () => {
    it('should wait for specified time', async () => {
      const start = Date.now();
      await TestUtils.delay(100);
      const end = Date.now();
      
      expect(end - start).toBeGreaterThanOrEqual(95); // Allow for small timing variations
    });
  });
});