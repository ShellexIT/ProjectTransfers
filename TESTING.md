# SDA Testing with Docker Compose

This project includes an end-to-end (E2E) testing setup for the **SDA (Shellex Document Automation)** application using [Cypress](https://www.cypress.io/) inside Docker containers.
The tests run against a frontend service defined in the same Docker Compose configuration.

---

## 🚀 Usage

### 1. Run All Tests

```bash
docker compose -f docker-compose.test.yml up --build --abort-on-container-exit
```

### 2. Run Only E2E Tests

```bash
docker compose -f docker-compose.test.yml run --rm sda-e2e-test
```

### 3. Run Only One Test File

```bash
docker compose -f docker-compose.test.yml run --rm sda-e2e-test npx cypress run --headless --spec "cypress/e2e/your-test-file.cy.js"
```

> **Note:**
>
> * Replace `cypress/e2e/your-test-file.cy.js` with the relative path to the test you want to run.
> * You can also run multiple files by separating them with commas:
>
>   ```bash
>   npx cypress run --spec "cypress/e2e/test1.cy.js,cypress/e2e/test2.cy.js"
>   ```

### 4. Build Test Containers (without running)

```bash
docker compose -f docker-compose.test.yml build
```

---

## 📝 Notes

* The frontend service (`sda-front-end`) is required for Cypress tests to run, since tests target:

  ```
  http://sda-front-end:7000
  ```

