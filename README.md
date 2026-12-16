# Sales & Inventory Management System

**A production-oriented full-stack application built with React.js, Python, FastAPI, SQLAlchemy and MySQL.**

> **Primary development instruction:** Use this README as the master project specification. Implement the application incrementally, understand the existing repository before modifying it, follow the documented architecture, write maintainable code, and validate every phase before proceeding.

---

## Run the application

Follow [local setup](docs/development/setup.md) for a fresh checkout. On the configured Windows workstation run `./start-local.ps1` once, then open [Stockroom](http://127.0.0.1:8000) or [API documentation](http://127.0.0.1:8000/docs). The API serves the compiled UI. Development email is saved locally unless SMTP is configured.

The repository tree below describes intended boundaries. The current implementation groups related features in Python modules under `backend/app/` and React views in `frontend/src/`. See [architecture](docs/architecture/architecture.md) for the mapping. Gmail SMTP has been tested locally. See [production deployment](docs/deployment/deployment.md) for HTTPS hosting and remaining operational checks.

# 1. Project Overview

Build a complete Sales and Inventory Management System that helps an organization manage customers, products, inventory, sales orders, approvals, notifications and business reports.

The application must support three user roles:

- **Sales:** Manage customers and create sales orders.
- **Manager:** Review, approve or reject orders requiring approval.
- **Admin:** Manage users, roles, products, categories, inventory and application settings. Review, approve or reject pending requests.

The application must be developed as a real-world software engineering project, following proper coding standards, modular architecture, database normalization, authentication, authorization, error handling, testing, documentation and deployment practices.

## Main business requirements

1. User registration and authentication.
2. Role-based access control.
3. Product and category management.
4. Customer management.
5. Inventory management.
6. Sales order creation and management.
7. Automatic inventory reservation.
8. Manager approval workflow.
9. Email notifications.
10. In-app notifications.
11. Sales and inventory dashboards.
12. Audit history.
13. Reliable database transactions.
14. Automated testing.
15. Deployment and CI/CD.

---

# 2. Technology Stack

Use the following technologies.

| Layer | Technology |
|---|---|
| Frontend | React.js |
| Language | JavaScript |
| Frontend build tool | Vite |
| UI styling | CSS Modules or organized CSS |
| Routing | React Router |
| Backend | Python 3.13 |
| API framework | FastAPI |
| Request validation | Pydantic v2 |
| ORM | SQLAlchemy 2.x |
| Database | MySQL 8.x / InnoDB |
| Database migrations | Alembic |
| Password hashing | Argon2id |
| Authentication | Secure access and refresh session strategy |
| Backend testing | Pytest and HTTPX |
| Frontend testing | Vitest and React Testing Library |
| End-to-end testing | Playwright |
| Version control | Git |
| Containerization | Docker and Docker Compose |
| CI/CD | GitHub Actions |

Do not introduce additional frameworks or libraries without explaining why they are needed.

Do not replace React with another frontend framework.

Do not replace FastAPI with another backend framework.

Do not introduce microservices for the initial version.

---

# 3. Architecture

Use a **Modular Monolith Architecture**.

The frontend and backend are separate applications. The backend is one deployable FastAPI application organized into independent business modules.

## High-level architecture

```text
                  USERS
       Sales / Manager / Admin
                    |
                    v
             REACT FRONTEND
                    |
              REST API / JSON
                    |
                    v
              FASTAPI BACKEND
                    |
          Authentication / RBAC
                    |
                    v
             BUSINESS MODULES
                    |
     +--------------+--------------+
     |              |              |
   Orders        Products       Customers
     |              |              |
     +--------------+--------------+
                    |
              SERVICE LAYER
                    |
          SQLALCHEMY / ORM
                    |
                    v
              MYSQL INNODB
                    |
             OUTBOX EVENTS
                    |
                    v
            BACKGROUND WORKER
                    |
                    v
              EMAIL PROVIDER
```

## Architectural requirements

- Keep HTTP routing separate from business logic.
- Keep database operations separate from API route handlers.
- Use service classes or service functions for business operations.
- Use SQLAlchemy for database access.
- Use Pydantic schemas for request and response validation.
- Use dependency injection for database sessions and authenticated users.
- Use database transactions for operations that modify multiple related tables.
- Keep business rules out of React components.
- Never trust frontend-provided prices, totals, role IDs or stock quantities.
- Never expose database credentials or application secrets.

---

# 4. Repository Structure

Maintain the following structure. Adjust only when there is a documented reason.

```text
sales-inventory-system/
│
├── README.md
├── .gitignore
├── .env.example
├── docker-compose.yml
│
├── docs/
│   ├── README.md
│   │
│   ├── architecture/
│   │   ├── architecture.md
│   │   ├── architecture-diagram.mmd
│   │   └── decisions.md
│   │
│   ├── database/
│   │   ├── database-design.md
│   │   ├── er-diagram.mmd
│   │   └── data-dictionary.md
│   │
│   ├── api/
│   │   └── api-contract.md
│   │
│   ├── development/
│   │   ├── setup.md
│   │   └── git-workflow.md
│   │
│   ├── testing/
│   │   └── test-plan.md
│   │
│   └── deployment/
│       └── deployment.md
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   ├── db/
│   │   ├── common/
│   │   └── modules/
│   │       ├── auth/
│   │       ├── users/
│   │       ├── products/
│   │       ├── customers/
│   │       ├── inventory/
│   │       ├── orders/
│   │       ├── approvals/
│   │       ├── notifications/
│   │       └── dashboard/
│   │
│   ├── alembic/
│   ├── tests/
│   ├── requirements.txt
│   └── alembic.ini
│
├── frontend/
│   ├── public/
│   └── src/
│       ├── api/
│       ├── assets/
│       ├── components/
│       ├── features/
│       │   ├── auth/
│       │   ├── products/
│       │   ├── customers/
│       │   ├── inventory/
│       │   ├── orders/
│       │   ├── approvals/
│       │   └── dashboard/
│       ├── hooks/
│       ├── layouts/
│       ├── routes/
│       ├── styles/
│       └── utils/
│
└── .github/
    └── workflows/
        └── ci.yml
```

Do not create unnecessary empty files or folders. Add them when implementing their respective modules.

---

# 5. Database Design

Use MySQL with the InnoDB storage engine.

Use normalized relational tables with appropriate primary keys, foreign keys, unique constraints, check constraints and indexes.

## Required tables

The initial database must contain these 16 business tables plus one infrastructure table, `sessions`, for refresh rotation and revocation. All 17 tables use the same audit rules.

| No. | Table | Purpose |
|---|---|---|
| 1 | users | User accounts and authentication |
| 2 | roles | Application roles |
| 3 | user_roles | User-role assignments |
| 4 | customers | Customer information |
| 5 | categories | Product categories |
| 6 | products | Product catalogue |
| 7 | inventory | Current inventory balances |
| 8 | inventory_movements | Stock movement ledger |
| 9 | sales_orders | Sales order header |
| 10 | sales_order_items | Individual order lines |
| 11 | stock_reservations | Reserved stock per order line |
| 12 | approval_requests | Manager approval decisions |
| 13 | order_status_history | Order state transition history |
| 14 | notifications | In-app notifications |
| 15 | outbox_events | Reliable asynchronous events |
| 16 | system_settings | Configurable business settings |

Do not create a different schema without first explaining the reason and updating the ER diagram and data dictionary.

## Audit fields — mandatory for every table

Every table must include these four standard audit columns:

| Column | MySQL type | Meaning |
|---|---|---|
| created_at | DATETIME(6) | Record creation timestamp |
| created_by | BIGINT NULL | User ID who created the record |
| updated_at | DATETIME(6) NULL | Last modification timestamp |
| updated_by | BIGINT NULL | User ID who last modified the record |

All four fields must be included in every table, including history, join, notification and outbox tables.

### Audit behavior

When inserting a record:

```text
created_at = current UTC timestamp
created_by = authenticated user ID
updated_at = NULL
updated_by = NULL
```

When updating a record:

```text
created_at = unchanged
created_by = unchanged
updated_at = current UTC timestamp
updated_by = authenticated user ID
```

For initial bootstrap or system-generated records, created_by and updated_by may be NULL.

The `users` table uses self-referencing audit foreign keys to `users.id`.

Use `ON DELETE RESTRICT` for audit user foreign keys.

Do not delete users who are referenced by historical business records. Deactivate accounts instead.

### Reusable audit implementation

Create a SQLAlchemy `AuditMixin`.

All models must inherit from it.

Do not duplicate audit column definitions across every model.

The authenticated actor must be supplied by the backend service layer. Never accept `created_by` or `updated_by` from the frontend request.

Set `updated_at` and `updated_by` together.

Do not rely only on SQLAlchemy `onupdate` to identify the acting user.

History and ledger tables must be treated as append-only even though they contain the standard audit columns.

## Database design rules

- Use `BIGINT AUTO_INCREMENT` for normal primary keys.
- Use composite primary keys for join tables where appropriate.
- Use `DECIMAL(12,2)` for monetary values.
- Use Python `Decimal` for monetary calculations.
- Never use floating-point arithmetic for financial values.
- Use `VARCHAR` with reasonable length limits.
- Use `utf8mb4`.
- Use `DATETIME(6)` for timestamps.
- Store timestamps consistently in UTC.
- Use explicit foreign keys.
- Avoid unnecessary nullable columns.
- Add indexes based on actual query patterns.
- Avoid hard deletion of business records with historical references.

## Important relationships

- Users and roles: many-to-many through user_roles.
- Categories and products: one-to-many.
- Products and inventory: one-to-one.
- Customers and sales orders: one-to-many.
- Sales orders and order items: one-to-many.
- Products and order items: one-to-many.
- Order items and stock reservations: one-to-zero-or-one in the initial design.
- Sales orders and approval requests: one-to-zero-or-one in the initial design.
- Sales orders and status history: one-to-many.
- Products and inventory movements: one-to-many.
- Users and notifications: one-to-many.

Keep the ER diagram synchronized with the actual SQLAlchemy models and migrations.

---

# 6. Inventory Management Rules

Inventory must support both physical stock and reserved stock.

The inventory table must contain:

```text
quantity_on_hand
quantity_reserved
```

Calculate available stock as:

```text
available_stock = quantity_on_hand - quantity_reserved
```

Enforce:

```text
quantity_on_hand >= 0
quantity_reserved >= 0
quantity_reserved <= quantity_on_hand
```

## Inventory reservation policy

**Decision: Reserve stock immediately when an order is submitted.**

Example:

Initial inventory:

```text
On hand: 10
Reserved: 0
Available: 10
```

Sales user submits an order for 3 units:

```text
On hand: 10
Reserved: 3
Available: 7
```

If approved:

```text
On hand: 7
Reserved: 0
Available: 7
```

If rejected:

```text
On hand: 10
Reserved: 0
Available: 10
```

## Inventory movement ledger

The `inventory_movements` table must include:

- product_id
- movement_type
- quantity_delta_on_hand
- quantity_delta_reserved
- reference_type
- reference_id
- notes
- standard audit fields

Examples:

| Operation | On-hand delta | Reserved delta |
|---|---:|---:|
| Stock receipt | +10 | 0 |
| Reservation | 0 | +3 |
| Approval/consumption | -3 | -3 |
| Rejection/release | 0 | -3 |

The inventory balance and corresponding movement records must be updated in the same database transaction.

Do not silently edit historical stock movements.

---

# 7. Sales Order and Approval Workflow

## Approval threshold

Initial approval threshold:

```text
50000.00 INR
```

The threshold must be stored in `system_settings`.

It must not be hardcoded into React components or Python business logic.

Approval condition:

```python
requires_approval = total_amount > approval_threshold
```

Exactly INR 50,000 does not require approval under the initial business rule.

## Order statuses

Use:

```text
PENDING_APPROVAL
CONFIRMED
REJECTED
CANCELLED
```

Do not add an unnecessary APPROVED status to the order lifecycle. Manager approval should transition the order to CONFIRMED when stock is consumed successfully in the same transaction.

## Order workflow

1. Sales user creates an order.
2. Backend validates customer and products.
3. Backend retrieves trusted product prices.
4. Multiply each tax-exclusive unit price by quantity. Apply the product percentage to that subtotal and round tax once per line to paise with Decimal ROUND_HALF_UP. Sum rounded taxes and add them to the order subtotal before evaluating approval.
5. Lock inventory rows in ascending product ID order within the order transaction.
6. Check the combined quantity requested per product against the locked balances.
7. Create the order header and items and flush to obtain their IDs without committing.
8. Reserve stock, linking each reservation to its order item, and append inventory movements.
9. If approval is required, create an approval request.
10. Record order status history.
11. Create the required notification/outbox event.
12. Commit all related database changes together.

For orders not requiring approval, confirm the order and consume its reservation within the same transaction.

For orders requiring approval:

- Manager receives an email notification.
- Manager views pending approvals.
- A Manager or Admin approves or rejects.
- Approval consumes the reservation.
- Rejection releases the reservation.
- Sales user receives the decision notification.

## Important authorization rules

- Only Manager or Admin privileges permit approval or rejection. No user can approve their own order.
- Only the creator or an Admin may cancel a PENDING_APPROVAL order. Require a nonblank reason, close the pending request, release reservations and record history atomically. Confirmed orders cannot be cancelled.
- Only pending approval requests can be decided.
- A request cannot be approved twice.
- Rejected orders cannot be approved.
- Cancelled orders cannot be approved.
- Unauthorized users cannot adjust inventory.
- Every state transition must be recorded.

---

# 8. Database Transactions and Concurrency

Use SQLAlchemy transaction management and MySQL InnoDB.

Inventory reservation and order creation must be atomic.

Use:

```sql
SELECT ... FOR UPDATE
```

to lock relevant inventory rows while checking and reserving stock.

When an order contains multiple products:

- Lock rows in a consistent order, such as ascending product ID.
- Check every product's available quantity.
- Reserve all products only if all are available.
- If one product fails validation, roll back the entire operation.

Never allow negative available stock.

Prevent duplicate processing of approval and cancellation requests.

Test concurrent orders to ensure two sales users cannot reserve the same available stock.

---

# 9. Authentication and Authorization

Build authentication in FastAPI and user-facing forms in React.

## Authentication features

- Signup.
- Login.
- Logout.
- Current authenticated user.
- Access token or session validation.
- Refresh token/session renewal.
- Password hashing.
- Account activation/deactivation.
- Role-based permissions.

Use Argon2id for password hashing.

Use short-lived access credentials and secure HTTP-only refresh cookies where cookie-based refresh is implemented.

Configure secure cookie attributes, CSRF protection, CORS and HTTPS appropriately for the deployment environment.

Never store plaintext passwords.

Never put privileged role assignment under public user control.

## Signup rules

Public signup at `/shop` creates a CUSTOMER account. Customers can browse active products, submit a basket with a delivery address and track their own orders. Staff use the separate workspace at `/`. Administrators provision staff from Users. A customer account cannot hold staff roles.

The client must not be able to register as:

- SALES
- MANAGER
- ADMIN

Manager and admin accounts must be created through an authorized administrator workflow or controlled bootstrap process.

## Authorization

Use backend dependencies for role and permission checks.

React protected routes are only for navigation and user experience.

FastAPI must independently enforce authorization for every protected API.

---

# 10. API Design

Use:

```text
/api/v1
```

as the API version prefix.

## Authentication

```text
POST /auth/signup
POST /auth/login
POST /auth/refresh
POST /auth/logout
GET  /auth/me
```

## Products

```text
POST   /products
GET    /products
GET    /products/{id}
PATCH  /products/{id}
```

## Customers

```text
POST   /customers
GET    /customers
GET    /customers/{id}
PATCH  /customers/{id}
```

## Inventory

```text
GET  /inventory
GET  /inventory/{product_id}
POST /inventory/adjustments
GET  /inventory/movements
```

## Orders

```text
POST /orders
GET  /orders
GET  /orders/{id}
POST /orders/{id}/cancel
```

## Approvals

```text
GET  /approvals/pending
GET  /approvals/{id}
POST /approvals/{id}/approve
POST /approvals/{id}/reject
```

## Dashboard

```text
GET /dashboard/summary
GET /dashboard/sales
GET /dashboard/inventory
GET /dashboard/approvals
```

Use appropriate HTTP status codes:

- 200: successful request.
- 201: resource created.
- 204: successful operation without response body.
- 400: invalid operation.
- 401: unauthenticated.
- 403: insufficient permissions.
- 404: resource not found.
- 409: business-state conflict or insufficient stock.
- 422: request validation failure.
- 500: unexpected internal error.

Use a consistent API error response structure.

Do not expose database errors, stack traces or secrets to the frontend.

---

# 11. Email and Notification Architecture

Use the transactional outbox pattern.

Do not send emails directly inside business database transactions.

When an order needs approval:

1. Create the order.
2. Create the approval request.
3. Create an outbox event.
4. Commit the transaction.
5. Background worker retrieves pending events.
6. Worker sends the email.
7. Worker marks the event as sent.
8. On failure, schedule a retry with backoff.

The outbox worker must support:

- Retry handling.
- Attempt counts.
- Failed event inspection.
- Idempotency.
- Structured logging.

Email delivery should be treated as at-least-once. Do not claim exactly-once delivery.

Also implement in-app notifications.

---

# 12. Frontend Requirements

Build a clean, responsive, professional business application.

Use reusable React components and feature-based organization.

## Required screens

### Authentication

- Login.
- Signup.
- Unauthorized/access denied.
- Session expiration handling.

### Sales dashboard

- Total sales.
- Total orders.
- Pending orders.
- Recent orders.
- Product availability.

### Manager dashboard

- Pending approval count.
- Approval history.
- Order review.
- Approve/reject actions.
- Rejection reason input.

### Admin dashboard

- User management.
- Role management.
- Product management.
- Category management.
- Inventory management.
- System settings.

### Product screens

- Product list.
- Product details.
- Create product.
- Edit product.
- Category management.

### Customer screens

- Customer list.
- Customer details.
- Create customer.
- Edit customer.

### Inventory screens

- Current stock.
- Available stock.
- Reserved stock.
- Inventory adjustments.
- Movement history.

### Sales order screens

- Create order.
- Select customer.
- Add multiple products.
- Select quantities.
- Display calculated totals.
- Submit order.
- View order details.
- View order status history.

### Approval screens

- Pending approval list.
- Approval details.
- Approve order.
- Reject order with mandatory reason.
- Approval history.

## Frontend engineering requirements

- Reusable components.
- Reusable form validation.
- Loading states.
- Error states.
- Empty states.
- Responsive layout.
- Accessible form controls.
- Consistent API client.
- Protected routes.
- Role-aware navigation.
- Centralized error handling.

Do not place all application logic inside `App.jsx`.

Do not duplicate API request logic across components.

Do not trust frontend-calculated totals or permissions.

---

# 13. Backend Coding Standards

Use clear separation of responsibilities.

A typical business module should contain:

```text
products/
├── router.py
├── schemas.py
├── models.py
├── service.py
├── repository.py
└── dependencies.py
```

Adapt this structure where a smaller module does not need every file.

## Coding standards

- Use Python type hints.
- Use SQLAlchemy 2.x typed mappings.
- Use Pydantic schemas.
- Use descriptive function and variable names.
- Keep functions focused.
- Avoid duplicate code.
- Use dependency injection.
- Use structured logging.
- Handle expected business exceptions explicitly.
- Keep transaction boundaries clear.
- Avoid broad exception handling that hides bugs.
- Do not expose sensitive information in logs.
- Do not use raw SQL string interpolation.
- Add docstrings to important business operations.

---

# 14. Audit and History Requirements

Every table must contain:

```text
created_at
created_by
updated_at
updated_by
```

Use a shared SQLAlchemy mixin.

The backend must populate the audit information from the authenticated user.

Do not accept audit actor IDs from the browser.

Use append-only history for:

- Inventory movements.
- Order status transitions.
- Important approval decisions.

Audit columns show who created or last updated a record. History tables provide the detailed sequence of business events. These are different responsibilities.

---

# 15. Testing Strategy

Testing is mandatory.

Do not mark a phase complete just because code has been generated.

## Backend tests

Test:

- Signup and login.
- Password verification.
- Role-based permissions.
- Unauthorized API access.
- Product creation and validation.
- Customer creation and validation.
- Inventory adjustments.
- Stock reservations.
- Stock release.
- Order total calculation.
- Approval threshold.
- Approval workflow.
- Rejection workflow.
- Duplicate approval prevention.
- Audit fields.
- Database rollback.
- Concurrent stock reservations.
- Outbox retry behavior.

## Critical business tests

Approval threshold boundary:

```text
₹49,999.00  -> No approval
₹50,000.00  -> No approval
₹50,001.00  -> Approval required
```

Inventory:

```text
On hand: 10
Reserved: 0
Available: 10
```

After reserving 3:

```text
On hand: 10
Reserved: 3
Available: 7
```

After approval:

```text
On hand: 7
Reserved: 0
Available: 7
```

After rejection instead:

```text
On hand: 10
Reserved: 0
Available: 10
```

Also test simultaneous orders attempting to reserve the last available stock.

## Frontend tests

Test:

- Login validation.
- Signup validation.
- Protected routes.
- Role-based navigation.
- Product forms.
- Customer forms.
- Order creation.
- Approval actions.
- API error handling.
- Loading and empty states.

## End-to-end tests

Test complete workflows from login through order creation, manager approval/rejection and final inventory changes.

---

# 16. Documentation Requirements

Documentation is part of the implementation, not an optional final task.

Maintain these files:

```text
docs/
├── architecture/
│   ├── architecture.md
│   ├── architecture-diagram.mmd
│   └── decisions.md
│
├── database/
│   ├── database-design.md
│   ├── er-diagram.mmd
│   └── data-dictionary.md
│
├── api/
│   └── api-contract.md
│
├── development/
│   ├── setup.md
│   └── git-workflow.md
│
├── testing/
│   └── test-plan.md
│
└── deployment/
    └── deployment.md
```

Keep diagrams synchronized with the actual implementation.

Document important architecture decisions and explain why they were made.

Update the README when commands, configuration or application functionality change.

---

# 17. Git and GitHub Workflow

Use Git throughout the project.

Never commit:

- `.env`
- Database passwords.
- API keys.
- Access tokens.
- Private keys.
- `.venv`
- `node_modules`
- Build output.
- Real customer data.

Use descriptive feature branches:

```text
feature/backend-foundation
feature/user-authentication
feature/product-management
feature/inventory-management
feature/order-management
feature/approval-workflow
feature/email-notifications
feature/dashboard
```

Use meaningful commits:

```text
docs: add initial architecture documentation
feat: implement database connection
feat(auth): implement sales user signup
feat(products): add product management APIs
feat(inventory): implement stock reservation
fix(orders): prevent duplicate approval
test(inventory): add concurrent reservation tests
```

Before committing:

1. Inspect Git status.
2. Inspect the diff.
3. Run relevant tests.
4. Ensure no secrets are staged.
5. Commit focused changes.

---

# 18. Development Phases and Completion Criteria

Implement the application in the following order.

## Phase 0 — Environment setup

- [x] Python environment.
- [x] Node.js and npm.
- [x] Git.
- [x] MySQL client.
- [x] Project directory.
- [x] Git repository.
- [x] Python virtual environment.

- [x] Verify [application database connectivity](docs/development/setup.md) before backend implementation.

## Phase 1 — System design

- [x] Confirm initial approval, cancellation, pricing, session and retry requirements.
- [x] Create architecture documentation.
- [x] Create architecture diagram.
- [x] Create ER diagram.
- [x] Define the 16 logical business tables.
- [x] Define logical relationships and integrity constraints.
- [x] Define order lifecycle.
- [x] Define inventory reservation strategy.
- [x] Define planned API routes and order submission rules.
- [ ] Validate each module's request and response schemas against OpenAPI during implementation.
- [x] Define audit strategy.

Review the [architecture decisions](docs/architecture/decisions.md) and [planned API contract](docs/api/api-contract.md) before implementation.

## Phase 2 — Backend foundation

- [x] Create FastAPI application.
- [x] Create environment configuration.
- [x] Configure SQLAlchemy.
- [x] Configure MySQL session management.
- [x] Create reusable declarative base.
- [x] Create audit mixin.
- [x] Configure Alembic.
- [x] Add health endpoint.
- [x] Test database connection.
- [x] Add structured logging.
- [x] Add global error handling.

**Completion criteria:** Backend starts, connects to MySQL, and passes basic tests.

## Phase 3 — Authentication and authorization

- [x] Create users model.
- [x] Create roles model.
- [x] Create user_roles model.
- [x] Create the audited sessions infrastructure table for refresh rotation and revocation.
- [x] Seed initial roles safely.
- [x] Create controlled initial admin setup.
- [x] Implement password hashing.
- [x] Implement signup.
- [x] Implement login.
- [x] Implement refresh/session handling.
- [x] Implement logout.
- [x] Implement current-user endpoint.
- [x] Implement RBAC.
- [x] Test authentication and permissions.

**Completion criteria:** Sales, Manager and Admin permissions work at the API level.

## Phase 4 — Products and customers

- [x] Create categories model.
- [x] Create products model.
- [x] Create customers model.
- [x] Implement CRUD APIs.
- [x] Implement validation.
- [x] Implement pagination and filtering.
- [x] Add tests.

**Completion criteria:** Authorized users can manage products and customers.

## Phase 5 — Inventory

- [x] Create inventory model.
- [x] Create inventory movements model.
- [x] Implement stock initialization.
- [x] Implement inventory adjustments.
- [x] Implement internal balance and ledger operations for reservation, release and consumption within the caller's transaction.
- [x] Implement stock movement history.
- [x] Implement row locking.
- [x] Add concurrency tests.

**Completion criteria:** Stock cannot become negative, and reservation accounting is consistent.

## Phase 6 — Sales orders

- [x] Create sales_orders model.
- [x] Create sales_order_items model.
- [x] Snapshot prices, tax rates, rounded taxes, the threshold and approval requirement. Enforce per-creator order idempotency.
- [x] Create stock_reservations and order_status_history after their parent tables.
- [x] Create system_settings and seed the INR 50,000.00 approval threshold.
- [x] Create approval_requests, notifications and outbox_events before enabling order submission.
- [x] Evaluate the configured threshold and persist required requests, notifications and events in the order transaction.
- [x] Implement order creation.
- [x] Calculate prices on the backend.
- [x] Implement Decimal calculations.
- [x] Implement order number generation.
- [x] Implement order listing and details.
- [x] Implement order cancellation.
- [x] Record status history.
- [x] Add transactional tests.

**Completion criteria:** Order creation, stock reservation and rollback work correctly.

## Phase 7 — Manager approvals

- [x] Implement admin management of the approval threshold.
- [x] Implement pending approval listing.
- [x] Implement Manager and Admin approval.
- [x] Implement Manager and Admin rejection.
- [x] Validate rejection reason.
- [x] Prevent self-approval.
- [x] Prevent duplicate decisions.
- [x] Consume or release reservations.
- [x] Record audit history.
- [x] Add workflow tests.

**Completion criteria:** Approval and rejection correctly update order state and inventory.

## Phase 8 — Notifications and email

- [x] Implement in-app notification retrieval and read status.
- [x] Verify events produced by order submission and approval decisions.
- [x] Implement background worker.
- [x] Integrate email provider (Gmail SMTP with STARTTLS).
- [x] Implement retry handling.
- [x] Implement failure logging.
- [ ] Prevent duplicate processing.
- [x] Add notification tests.

**Completion criteria:** Business transactions remain successful even when the email provider is temporarily unavailable.

## Phase 9 — React frontend

- [x] Set up application routing.
- [x] Create application layouts.
- [x] Create login and signup.
- [x] Integrate authentication APIs.
- [x] Implement protected routes.
- [x] Implement role-aware navigation.
- [x] Create product screens.
- [x] Create customer screens.
- [x] Create inventory screens.
- [x] Create order screens.
- [x] Create approval screens.
- [x] Create notification UI.
- [x] Add loading and error handling.
- [x] Add responsive styling.

**Completion criteria:** All business workflows can be performed through the React UI.

## Phase 10 — Dashboard and reporting

- [x] Sales summary.
- [x] Order summary.
- [x] Pending approvals.
- [x] Inventory overview.
- [x] Low-stock indicators.
- [x] Recent activity.
- [x] Role-specific dashboards.

**Completion criteria:** Dashboard data matches database records and respects user permissions.

## Phase 11 — Quality assurance

- [x] Backend unit tests.
- [x] Backend integration tests.
- [x] Frontend component tests.
- [x] End-to-end tests.
- [x] Authentication security tests.
- [x] RBAC security tests.
- [x] Concurrent stock reservation tests.
- [x] Transaction rollback tests.
- [x] Error handling tests.
- [ ] Performance checks.

**Completion criteria:** All required tests pass and critical business workflows are verified.

## Phase 12 — Deployment and CI/CD

- [x] Create Dockerfiles.
- [x] Create Docker Compose configuration.
- [x] Verify the local Compose API, worker, MySQL migration and a test-schema restore with `./verify-compose.ps1`.
- [ ] Configure production environment variables.
- [ ] Configure MySQL deployment.
- [ ] Configure frontend hosting.
- [ ] Configure backend hosting.
- [ ] Configure worker deployment.
- [x] Add GitHub Actions.
- [x] Add automated tests to CI.
- [ ] Configure database backups.
- [ ] Configure logging and monitoring.
- [x] Document deployment.

**Completion criteria:** Application can be deployed and operated using documented instructions.

---

# 19. Rules for Codex — Mandatory Development Instructions

When working on this repository, follow these instructions.

## Before changing code

1. Inspect the existing repository.
2. Read this README.
3. Read relevant documentation under `docs/`.
4. Identify what has already been implemented.
5. Check Git status.
6. Do not overwrite existing working files without inspecting them.
7. Do not recreate files that already exist.
8. Identify dependencies and possible side effects before making changes.

## During implementation

1. Work on one phase or a clearly defined subtask at a time.
2. Explain the design before introducing major architectural changes.
3. Use the agreed technology stack.
4. Follow the existing folder structure.
5. Implement complete functionality, not placeholder methods.
6. Use proper validation and error handling.
7. Write tests for business logic.
8. Update documentation alongside code.
9. Keep audit fields consistent across all tables.
10. Maintain database migrations.
11. Do not bypass business rules for the sake of making tests pass.
12. Do not silently change the agreed approval or inventory policy.

## Before marking a task complete

1. Run relevant tests.
2. Run linting and formatting checks where configured.
3. Verify database migrations.
4. Check API behavior.
5. Check that audit fields are correctly populated.
6. Inspect Git diff.
7. Update the project checklist.
8. Report any incomplete work honestly.

Never claim tests passed if they were not run.

Never claim a feature is implemented if it is only scaffolded.

Never skip a failed test without explaining why.

## When a requirement is unclear

- Explain the ambiguity.
- Suggest a reasonable implementation.
- Ask before making a decision that changes business behavior, data structure or security.
- Do not introduce unnecessary technologies.

## Important restrictions

- Do not use SQLite as a replacement for the required MySQL database in the actual application.
- Do not use floating-point numbers for money.
- Do not trust frontend totals.
- Do not trust frontend role assignments.
- Do not store plaintext passwords.
- Do not allow negative stock.
- Do not send emails inside database transactions.
- Do not delete historical business records.
- Do not bypass audit fields.
- Do not create microservices for this initial project.
- Do not commit secrets.
- Do not generate the entire project in one unreviewed operation.

---

# 20. How to Work with Codex

Use the following development cycle.

### Step 1 — Repository assessment

Ask Codex:

"Read README.md and all relevant docs. Inspect my existing repository, identify what is implemented, identify missing work, inspect Git status, and prepare a phase-by-phase implementation plan. Do not modify files yet."

### Step 2 — Implement one phase

Example:

"Implement Phase 2: Backend Foundation according to README.md. Inspect existing files first. Create the FastAPI application, Pydantic Settings configuration, SQLAlchemy connection/session management, reusable base, audit mixin and Alembic configuration. Include tests. Explain the purpose of every major component."

### Step 3 — Review implementation

Ask:

"Review the implementation against README.md. Identify architectural issues, security problems, missing audit fields, transaction problems and incomplete functionality. Run the tests and report actual results. Fix issues before declaring the phase complete."

### Step 4 — Update documentation

Ask:

"Update the architecture documentation, data dictionary, API documentation and project checklist to match the actual implementation. Do not document functionality that has not been implemented."

### Step 5 — Move to the next phase

Only move forward after the current phase passes its completion criteria.

---

# 21. Definition of Done

The project is complete only when:

- All required modules are implemented.
- All 16 business tables and the sessions infrastructure table are created through Alembic migrations.
- All tables contain the four audit columns.
- User authentication and RBAC work correctly.
- Products and customers can be managed.
- Inventory reservation and release are reliable.
- Sales orders are calculated on the backend.
- Manager approval works correctly.
- Email and in-app notifications work.
- Transaction failures roll back correctly.
- Concurrent stock reservation is safe.
- React frontend supports all business workflows.
- Dashboard information is accurate.
- Automated tests pass.
- API and architecture documentation are current.
- Docker and deployment instructions work.
- GitHub Actions CI runs successfully.
- A new developer can clone the repository and follow the setup guide.

---

# Final Instruction

Build this project as a professional, maintainable and production-oriented application.

Prioritize correctness, security, database integrity, clean architecture and understandable code over speed.

Teach the reasoning behind important implementation decisions. I want to understand the application well enough to explain the architecture, database design, API implementation, transactions, authentication, inventory consistency and approval workflow in a technical interview.

**Start by inspecting the existing repository and reporting the current implementation status. Do not immediately generate the entire application.**
