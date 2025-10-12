# Continuous Integration (CI) Documentation

## Overview

This project uses GitHub Actions for Continuous Integration to ensure code quality, run tests, and validate the microservices architecture. The CI pipeline automatically builds, tests, and lints all services whenever code is pushed to the `main` or `staging` branches or when pull requests are created.

## CI Pipeline Architecture

The CI pipeline consists of 5 main jobs that run in parallel and sequentially:

1. **build-microservices** - Builds all Docker containers
2. **test-microservices-and-e2e** - Runs unit, integration, and end-to-end tests
3. **lint-backend** - Lints the Node.js backend service
4. **lint-frontend** - Lints the React frontend service
5. **lint-data-fetching** - Lints the Python data-fetching service
6. **lint-document-creation** - Lints the Python document-creation service

## Trigger Events

The CI pipeline is triggered on:

- **Push** to `main` or `staging` branches
- **Pull Request** targeting `main` or `staging` branches

## Services Overview

### Microservices Architecture

The project consists of 4 main microservices:

| Service                 | Technology       | Port | Description                          |
| ----------------------- | ---------------- | ---- | ------------------------------------ |
| `sda-back-end`          | Node.js/Express  | 4000 | Main backend API service             |
| `sda-data-fetching`     | Python/FastAPI   | 5000 | Data processing and fetching service |
| `sda-document-creation` | Python           | 6000 | Document generation and manipulation |
| `sda-front-end`         | React/TypeScript | 7000 | Frontend user interface              |

### Supporting Services

| Service                   | Technology   | Port | Description          |
| ------------------------- | ------------ | ---- | -------------------- |
| `sda-db-back-end`         | PostgreSQL   | 4001 | Primary database     |
| `sda-monitoring-loki`     | Grafana Loki | 3334 | Log aggregation      |
| `sda-monitoring-promtail` | Promtail     | -    | Log shipping agent   |
| `sda-monitoring-grafana`  | Grafana      | 3333 | Monitoring dashboard |

## CI Jobs Details

### 1. Build Microservices

**Job**: `build-microservices`  
**Runs on**: `ubuntu-latest`  
**Dependencies**: None (runs first)

**Steps**:

1. Checkout code
2. Set up Docker Buildx
3. Build all microservices using `docker compose build --parallel`
4. Verify Docker images were built successfully
5. Verify services can start with `docker compose up -d --wait`
6. Cleanup containers and system

**Environment Variables**:

- `COMPOSE_PROFILES`: `back-end,data-fetching,document-creation,front-end,monitoring`

### 2. Test Microservices and E2E

**Job**: `test-microservices-and-e2e`  
**Runs on**: `ubuntu-latest`  
**Dependencies**: `build-microservices` (must complete successfully first)

**Steps**:

1. Checkout code
2. Set up Docker Buildx
3. Run tests using `docker compose -f docker-compose.test.yml up --build --abort-on-container-exit`
4. Cleanup test containers

**Test Configuration**:

- Uses `docker-compose.test.yml` for test-specific container configuration
- Runs unit tests for each service
- Executes end-to-end tests with Cypress
- Tests run in isolated containers

### 3. Lint Backend

**Job**: `lint-backend`  
**Runs on**: `ubuntu-latest`  
**Dependencies**: None (runs in parallel)

**Steps**:

1. Checkout code
2. Set up Node.js 20 with npm caching
3. Install dependencies from `back-end/package-lock.json`
4. Run ESLint: `npm run lint`

**Technology**: Node.js, ESLint

### 4. Lint Frontend

**Job**: `lint-frontend`  
**Runs on**: `ubuntu-latest`  
**Dependencies**: None (runs in parallel)

**Steps**:

1. Checkout code
2. Set up Node.js 20 with npm caching
3. Install pnpm globally
4. Install dependencies using pnpm
5. Run linting: `pnpm run lint`

**Technology**: React, TypeScript, pnpm, ESLint

### 5. Lint Data-Fetching

**Job**: `lint-data-fetching`  
**Runs on**: `ubuntu-latest`  
**Dependencies**: None (runs in parallel)

**Steps**:

1. Checkout code
2. Set up Python 3.11
3. Install dependencies and pylint
4. Run pylint with error-focused configuration

**Lint Configuration**:

```bash
pylint --disable=C,R,W --enable=E,F .
```

- Disables: Convention, Refactor, Warning
- Enables: Error, Fatal

**Technology**: Python, FastAPI, pylint

### 6. Lint Document-Creation

**Job**: `lint-document-creation`  
**Runs on**: `ubuntu-latest`  
**Dependencies**: None (runs in parallel)

**Steps**:

1. Checkout code
2. Set up Python 3.11
3. Install dependencies and pylint
4. Run pylint with error-focused configuration

**Lint Configuration**:

```bash
pylint --disable=C,R,W --enable=E,F .
```

**Technology**: Python, pylint

## Docker Configuration

### Development Environment

**File**: `docker-compose.yml`

- Uses development targets for all services
- Includes volume mounts for hot reloading
- Configures all necessary ports and dependencies
- Includes monitoring stack (Loki, Promtail, Grafana)

### Test Environment

**File**: `docker-compose.test.yml`

- Uses test targets for all services
- Optimized for testing (no database dependencies for unit tests)
- Includes E2E testing with Cypress
- Isolated test containers

## Viewing CI Logs

1. Check GitHub Actions tab in the repository
2. Click on the specific workflow run
3. Expand individual job steps to view detailed logs
4. Download logs as artifacts if needed

## Troubleshooting

### Common Issues

1. **Build Failures**:

   - Check Dockerfile syntax
   - Verify all dependencies are properly installed
   - Ensure all required environment variables are set

2. **Test Failures**:

   - Review test logs for specific error messages
   - Check if all services can start independently
   - Verify test data and fixtures are correct

3. **Lint Failures**:

   - Fix code style issues according to linter rules
   - Update linting configuration if needed
   - Ensure all imports and dependencies are correct

## Best Practices

### Code Quality

1. **Write tests first** (TDD approach)
2. **Keep functions small and focused**
3. **Use meaningful variable and function names**
4. **Add proper error handling**
5. **Follow consistent code formatting**

### Pull Requests

1. **Ensure all CI checks pass** before merging
2. **Write descriptive commit messages**
3. **Keep PRs focused and small**
4. **Include tests for new features**
5. **Update documentation as needed**

## Configuration Files

- **CI Workflow**: `.github/workflows/ci.yml`
- **Docker Compose**: `docker-compose.yml`
- **Test Configuration**: `docker-compose.test.yml`

## Security Considerations

1. **Environment Variables**: Never commit secrets to the repository
2. **Dependencies**: Regularly update dependencies for security patches
