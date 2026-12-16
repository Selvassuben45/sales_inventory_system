# Repository Guidelines

## Project Structure

- `frontend/src/` contains the React application. `main.jsx` mounts `App.jsx`. Put imported images in `src/assets/` and files served unchanged in `frontend/public/`.
- `backend/app/` contains the Python 3.13 FastAPI modules. Keep order transactions in `orders.py`, inventory operations in `catalog.py` and delivery in `worker.py`. Review generated migrations under `backend/alembic/versions/`.
- `docs/` contains the architecture, API contract, database diagrams, and development guides. Update the relevant documents when changing a contract or schema.

## Build and Development Commands

Run these commands from `frontend/` with Node.js 22 and npm.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install dependencies from the lockfile. |
| `npm run dev` | Start the Vite development server. |
| `npm run lint` | Check JavaScript and JSX with ESLint. |
| `npm run build` | Create the production bundle in `dist/`. |
| `npm run preview` | Serve the latest build locally. |

Activate the virtual environment in `backend/`. Run `pip install -r requirements.txt`, `alembic upgrade head` and `python -m app.bootstrap` before starting `uvicorn app.main:app --reload`. See the [setup guide](docs/development/setup.md) for database configuration and combined UI startup.

## Coding Style and Naming

Follow `App.jsx` for JavaScript and JSX. Use two-space indentation, single quotes, and no trailing semicolons. Use PascalCase for components and their files, and camelCase for functions and variables. For new Python modules, use four spaces and snake_case names. Calculate order totals on the server with Python `Decimal`.

## Testing Guidelines

Use [the test plan](docs/testing/test-plan.md). No numeric coverage threshold is configured.

- Pytest and HTTPX — run `python -m pytest` from `backend/` with an isolated MySQL test database. Use `tests/test_*.py`.
- Vitest and React Testing Library — colocate `*.test.jsx` with components. Run `npm test` from `frontend/`. Playwright uses `npm run e2e` and a test server on port 8011.

Cover orders below, at, and above INR 50,000 and concurrent reservations against limited stock.

## Commits and Pull Requests

There is no commit history yet. Follow the [Git workflow](docs/development/git-workflow.md) with small, focused commits such as `fix(inventory): prevent overselling during reservation`. Review `git diff --cached` for secrets and generated files. Keep `.env` local.

Describe the change and checks run in each pull request. Link related issues, include screenshots for visible UI changes, and review available CI results before merging.
