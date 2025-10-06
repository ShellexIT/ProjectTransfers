# Backend Unit Testing Setup

This document explains how to run and extend the unit testing setup for the Node.js backend.

## Overview

The testing setup uses:
- `Jest` - Testing framework
- `Supertest` - HTTP assertions for Express apps
- `helpers` - Reusable testing helpers

## Running Tests

### Basic Commands

```bash
# For local testing , cd into desired directory, example back-end 
# (change `you` for your user path)
cd /home/< you >/Desktop/ShellexDocumentAutomation/back-end
npm install # make sure npm is downloaded on your pc

# Run all tests
npm test

# Run tests in watch mode (re-runs on file changes)
npm run test:watch

# Run tests with coverage report
npm run test:coverage

# Run tests for CI (no watch, coverage included)
npm run test:ci
```

### Docker Testing

```bash
# Build and run tests in Docker, use `sudo docker` if on linux
docker build -t backend-test .
docker run --rm backend-test npm test

# Run with coverage
docker run --rm backend-test npm run test:coverage
```

## Making Tests

### Unit Tests Example

```
const myFunction = require('../../src/myFunction');

describe('myFunction', () => {
  it('should return expected result', () => {
    const result = myFunction('input');
    expect(result).toBe('expected');
  });
});
```

### Integration Tests Example

```
const request = require('supertest');
const app = require('../../app');

describe('POST /api/users', () => {
  it('should create a new user', async () => {
    const userData = { name: 'John', email: 'john@example.com' };
    
    const response = await request(app)
      .post('/api/users')
      .send(userData)
      .expect(201);
    
    expect(response.body).toHaveProperty('id');
    expect(response.body.name).toBe(userData.name);
  });
});
```

### Using Test Utilities

```
const TestUtils = require('../helpers/testUtils');

describe('API Tests', () => {
  it('should validate response structure', async () => {
    const response = await TestUtils.createRequest(app, 'GET', '/api/users');
    
    TestUtils.validateResponseStructure(response, {
      users: 'object',
      count: 'number',
      message: 'string'
    });
  });
});
```

## Best Practices

Check the [WIKI](https://github.com/ADGLx/ShellexDocumentAutomation/wiki/Testing-Plan-and-Continuous-Integration) for structure and basic conventions


## Coverage Reports

After running `npm run test:coverage`, reports will be in `coverage/` directory:
- `coverage/lcov-report/index.html` - Visual coverage report
- `coverage/lcov.info` - Coverage data for CI tools

## Adding New Routes/Features

When adding new routes or features:

1. **Write tests first** (TDD approach):
   ```javascript
   describe('GET /api/new-feature', () => {
     it('should return expected data', async () => {
       // Test goes here before implementing the route
     });
   });
   ```

2. **Test both success and error cases**:
   ```javascript
   describe('POST /api/users', () => {
     it('should create user with valid data', async () => {
       // Succ 
     });
     
     it('should return 400 for invalid data', async () => {
       // Fail 
     });
   });
   ```

## Configuration

### Jest Configuration (`jest.config.js`)
- Setup files: `tests/setup.js`


### Run specific test file
npm test -- tests/unit/app.test.js

### TODO 

Integrate with CI/CD pipeline using `npm run test:ci` , 
the structure I made here may need to be torn down for the GitHub actions, 
see ticket [#23](https://github.com/ADGLx/ShellexDocumentAutomation/issues/23) and [#27](https://github.com/ADGLx/ShellexDocumentAutomation/issues/27)