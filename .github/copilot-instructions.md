## ShellexDocumentAutomation — Copilot Instructions

Be brief and focused. This repo is a small microservice system composed of several services (front-end, back-end, Python microservices, monitoring) designed to run under Docker Compose. Use the references below to make edits that match the project's conventions.

- **Big picture:** microservices orchestrated by `docker-compose.yml`.
  - Node/TypeScript back-end: [back-end](back-end) (Express-style controllers/services/repositories). Example pattern: dependency-injected repositories used by services (see `back-end/src/services/documentService.ts`).
  - React front-end: [front-end](front-end) (Vite + React + TypeScript).
  - Python services: `data-fetching` and `document-creation` (FastAPI/Uvicorn style).
  - Monitoring: `monitoring/` (Loki, Promtail, Grafana configs).

- **Run & Dev workflows (discoverable):**
  - Full dev stack: `docker compose --profile dev up --build` or the shorthand used in docs: `docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile dev up --build`.
  - Run a single service: `docker compose up sda-<service-name>` (e.g. `sda-document-creation`).
  - Back-end local dev: use the container profile `back-end-dev` or run scripts in `back-end/package.json` (`dev`, `build`, `test`, `typecheck`). The back-end exposes port `3000` in compose.
  - Front-end local dev: `pnpm`/`npm`/`yarn` `dev` (package.json `dev` runs `vite`). The front-end exposes port `7000` and cypress e2e uses the container host `sda-front-end:7000`.

- **Key scripts & CI cues:**
  - Back-end: see [back-end/package.json](back-end/package.json) — `dev`, `build` (`tsc`), `typecheck`, `lint`, `test` (Vitest).
  - Front-end: see [front-end/package.json](front-end/package.json) — `dev`, `build`, `test` (Vitest).
  - Use `pnpm` where lockfiles exist (`pnpm-lock.yaml` in many service directories).

- **Testing:**
  - Unit tests: `vitest` for both front-end and back-end (scripts `test`, `test:coverage`).
  - E2E tests: Cypress config at [cypress.config.js](cypress.config.js). In Docker, Cypress expects `baseUrl` `http://sda-front-end:7000`. CI disables video and sets retries.

- **Project-specific conventions & patterns:**
  - Service naming in compose: `sda-<service-name>` and profiles like `dev`, `prod`, `back-end-dev`, `front-end`.
  - Logs are mounted under `monitoring/logs/*` in compose; use those volumes for debugging runtime issues.
  - Shared test inputs and templates are in `sharedFiles/` and mounted into front-end and Python services.
  - Back-end structure: `controllers/` → `services/` → `repositories/`. Follow the same DI pattern when adding new features (see `back-end/src/services/documentService.ts`).
  - TypeScript build: `tsc` produces `dist/server.js`; `start` runs the compiled output.

- **Integration points & external dependencies to be aware of:**
  - Database settings come from envs like `DATABASE_URL` injected into compose and Dockerfiles.
  - Resend email API key `RESEND_API_KEY` used by back-end (env var present in compose build args).
  - Monitoring stack (Loki/Promtail/Grafana) reads service logs from mounted paths.

- **When editing code:**
  - Run `pnpm run typecheck` / `pnpm run build` for the back-end before pushing large changes.
  - Run `pnpm run lint` and `pnpm run lint:fix` where available.
  - For front-end UI changes, run `vite` locally (`pnpm dev`) or use `docker compose --profile front-end up --build` to run in-container.

- **Useful files to inspect for clarification:**
  - `docker-compose.yml` — service orchestration and profiles
  - `back-end/package.json`, `front-end/package.json` — scripts and dev commands
  - `cypress.config.js` — e2e behavior and Docker-specific flags
  - `monitoring/` — logging and observability config

If anything here is unclear or you want additional coverage (examples for PR templates, lint rules, or local debug recipes), tell me which area to expand and I will iterate.
