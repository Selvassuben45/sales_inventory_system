# System architecture

## Architectural style

Use a **modular monolith** for the initial release. The frontend is a separate React application. The backend is one FastAPI application with clearly separated business modules. Modules share one MySQL database and one deployment unit initially.

This is simpler to build, test, deploy, and debug than microservices while preserving clear boundaries that can be extracted later if there is a real operational need.

## Runtime components

1. **React frontend**: renders screens, performs client-side usability validation, and calls backend APIs.
2. **FastAPI application**: exposes versioned REST endpoints, authenticates requests, validates input, applies authorization, and coordinates business operations.
3. **Domain/service layer**: owns business rules such as order totals, approval thresholds, reservation, release, and confirmation.
4. **Repository/data-access layer**: uses SQLAlchemy to read and write MySQL records.
5. **MySQL InnoDB**: stores transactional business data and audit history.
6. **Outbox worker**: asynchronously delivers email events created in the same database transaction as the business change.
7. **Email provider**: external delivery service; credentials are supplied through environment configuration.

## Request flow

React -> HTTPS/JSON -> FastAPI router -> authentication/authorization -> service -> SQLAlchemy/repository -> MySQL.

For an order submission, the service calculates prices and totals from trusted database data, locks inventory rows, checks availability, reserves stock, creates order records and audit history, and writes an outbox event when approval notification is required. These database writes commit or roll back together.

The outbox worker sends email after commit. Email delivery must not be performed while holding the order transaction open.

## Backend module boundaries

- `auth`: login, logout, refresh/session handling, current-user identity
- `users`: user lifecycle and role assignments
- `products`: product and category management
- `customers`: customer records
- `inventory`: stock balances, reservations, movements, adjustments
- `orders`: order headers, lines, pricing, lifecycle
- `approvals`: manager decisions and authorization
- `notifications`: in-app notifications and email event processing
- `dashboard`: read-oriented summaries and reporting

## Security boundaries

- The browser is untrusted. Never trust client-provided role, price, total, user ID, or stock balance.
- The backend derives the acting user from the authenticated session/token.
- Every privileged endpoint checks permissions server-side.
- Signup assigns only the SALES role. Privileged roles are assigned through an authorized admin process or controlled bootstrap.
- Use a least-privilege database account, secret configuration, explicit CORS origins, and HTTPS in deployed environments.

## Reliability and concurrency

- Use InnoDB transactions for multi-table business operations.
- Lock inventory rows with `SELECT ... FOR UPDATE` while reserving or consuming stock.
- Lock rows in a consistent order (for example, ascending product ID) to reduce deadlocks.
- Add appropriate unique constraints and idempotency protections for retried requests.
- Use a transactional outbox for email. Delivery is at-least-once in practice, so handlers must be idempotent and duplicate sends should be mitigated.
- Add retries with backoff and a way to inspect failed events.

## Deployment shape

Initially deploy the React static build, FastAPI application, MySQL database, and outbox worker as separate runtime processes/services. They can be packaged with Docker Compose for local development. Do not split the backend into microservices without a demonstrated need.

## Implementation map

The backend uses a module per related set of workflows to keep transaction ownership explicit. core.py configures sessions, the base and audit fields. models.py maps the 17 tables. auth.py covers identity, permissions and administration. catalog.py owns master data and stock movement functions. orders.py owns submission and decisions. reports.py handles summaries and inboxes. worker.py claims committed events with a lease and delivers outside the database transaction. main.py serves the API and web.py optionally serves the React build.

React uses App.jsx for session state, Workspace.jsx for role-aware navigation, lists and business actions, Forms.jsx for input and api.js for transport and renewal. The low-stock indicator uses five available units as a display threshold.
