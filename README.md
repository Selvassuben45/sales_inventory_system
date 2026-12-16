# Stockroom · Sales & Inventory Management

![React](https://img.shields.io/badge/React-19-087EA4) ![FastAPI](https://img.shields.io/badge/FastAPI-009688) ![Python](https://img.shields.io/badge/Python-3.13-3776AB) ![MySQL](https://img.shields.io/badge/MySQL-8-4479A1)

Stockroom lets staff manage stock, review high-value orders and track deliveries. Customers shop through a separate portal and can see only their own orders.

[Quick start](#quick-start) · [Try the approval workflow](#try-the-approval-workflow) · [API contract](docs/api/api-contract.md) · [Deployment](docs/deployment/deployment.md)

## Stockroom in 24 seconds

Follow a ₹63,000 laptop order from checkout through approval, dispatch and delivery. The loop uses a test account and sample data.

![Stockroom demo showing a salesperson submitting an order and an Admin approving, dispatching and marking it delivered](docs/screenshots/stockroom-demo.gif)

[View the dashboard](docs/screenshots/dashboard.png) · [Read the step-by-step walkthrough](#try-the-approval-workflow)

## Who can do what?

| Role | Main tasks |
| --- | --- |
| Sales | Maintain customer details, check availability and submit orders. |
| Manager | Approve or reject requests, review sales and dispatch confirmed orders. |
| Admin | Manage products, inventory, users, roles, approval settings and email retries. Admins can also review orders. |
| Customer | Browse products, place orders and track delivery from the shop. |

Public signup and first-time Google sign-in create customer accounts. An Admin creates staff accounts and assigns roles. Deactivating a user revokes existing sessions and preserves order history.

| Product details | Approval review | Customer shop |
| --- | --- | --- |
| ![Product specifications](docs/screenshots/product.png) | ![Order awaiting review](docs/screenshots/approval.png) | ![Customer catalog](docs/screenshots/shop.png) |

Screenshots use synthetic data from the test environment.

## Quick start

### GitHub Codespaces demo

[Create a two-core Codespace](https://codespaces.new/Selvassuben45/sales_inventory_system?quickstart=1) or choose **Code → Codespaces** on GitHub. Wait for the startup log to show `Stockroom ready`. Open port 8000 in **Ports**. The demo runs a separate MySQL instance with six products and 27 sample orders. Email stays in local previews.

The owner can open `.local/assessment.env` in the private editor for the generated passwords. Use `admin@example.org`, `demo.sales@example.org` or `demo.manager@example.org` with the matching password. Never share the environment file. For customer checkout, create a test account under `/shop`.

Use synthetic data only. Keep MySQL private. Share only port 8000 during a supervised demo, then stop the Codespace to conserve compute. Stored Codespaces still consume storage. Rebuilding the container can reset demo data.

### Local Docker Compose

Use Docker with Compose to run the React build, FastAPI, MySQL and the email worker together. For separate development servers, follow the [Windows setup guide](docs/development/setup.md).

### 1. Configure a fresh checkout

```sh
git clone https://github.com/Selvassuben45/sales_inventory_system.git
cd sales_inventory_system
cp .env.example .env
```

Edit the root `.env` locally before starting Compose. Keep it out of Git.

| Variable | Local configuration |
| --- | --- |
| `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | Add two distinct random URL-safe passwords for Compose. |
| `SECRET_KEY` | Replace the placeholder with a random secret of at least 32 characters. |
| `DATABASE_URL` | Compose supplies this automatically. For native development, set the local MySQL connection string. |
| `APP_ENV`, `CORS_ORIGINS` | Keep development mode and include the exact browser origin. |
| `SMTP_HOST` | Leave blank for local email previews. Configure Gmail only when ready to send real messages. |
| `GOOGLE_CLIENT_ID` | Optional Google web client ID. Register the browser origin with Google. |

### 2. Initialize the database and start the services

```sh
docker compose build
docker compose up -d --wait db
docker compose run --rm api alembic upgrade head
docker compose run --rm api python -m app.bootstrap
docker compose up -d --wait api worker
```

On an empty database, bootstrap prompts for the initial Admin password. The default local login is `admin@example.org`. Run bootstrap before opening registration.

| Local service | Address |
| --- | --- |
| Staff workspace | [127.0.0.1:8000](http://127.0.0.1:8000/) |
| Customer shop | [Shop](http://127.0.0.1:8000/shop) |
| Interactive API documentation | [Swagger UI](http://127.0.0.1:8000/docs) |
| Database connectivity | [Health check](http://127.0.0.1:8000/health) |

Stop the stack with `docker compose down`. The named MySQL volume retains your data.

## Try the approval workflow

The default threshold is **₹50,000**. An order exactly at the threshold confirms automatically. Only a higher total requires review.

1. As Admin, create a category and a product priced at ₹60,000. Set a sample tax rate of 5% and receive four units under **Inventory → Adjust**.
2. Create a Sales account under **Users**. Sign in with that account in another browser profile and add a customer with a phone number and delivery address.
3. Submit an order for one unit. The total is ₹63,000. Stock shows four on hand, one reserved and three available.
4. Return to the Admin account and open **Approvals**. Approve the request. Stock now shows three on hand and zero reserved.
5. Submit a second order and reject it with a reason. Stock stays at three, and the reservation is released.
6. Open **Outbox** to inspect both approval requests and decision messages. Local previews appear as `PREVIEW`.

```mermaid
flowchart TD
    A[Validate order and reserve stock] --> B{Total above threshold?}
    B -->|No| C[Confirm and deduct stock]
    B -->|Yes| D[Pending approval]
    D -->|Approve| C
    D -->|Reject| E[Release reservation]
    D -->|Cancel| E
    C --> F[Dispatch and track delivery]
```

A Manager or Admin can decide another user's request. Self-approval is blocked. Only the creator or an Admin can cancel a pending order, and a reason is required.

## Architecture

```mermaid
flowchart LR
    Staff[Staff workspace] --> API[FastAPI]
    Shop[Customer shop] --> API
    API --> DB[(MySQL)]
    DB -->|Outbox events| Worker[Email worker]
    Worker -->|STARTTLS| SMTP[Gmail SMTP]
    Worker -->|Development| Preview[Local previews]
```

- **Pricing** uses tax-exclusive product prices. The API rounds each line's tax half-up to paise and stores the rate and amount on the order line.
- **Inventory** uses row locks and reservations to protect available stock. A per-creator idempotency key protects against duplicate submissions.
- **Email** is queued in the same transaction as the order change. The worker makes up to six automatic attempts. Admins can queue one additional attempt for a failed message. SMTP acceptance does not guarantee inbox delivery.

### Core database relationships

```mermaid
erDiagram
    CUSTOMERS ||--o{ SALES_ORDERS : places
    USERS ||--o{ SALES_ORDERS : creates
    SALES_ORDERS ||--|{ SALES_ORDER_ITEMS : contains
    PRODUCTS ||--o{ SALES_ORDER_ITEMS : references
    PRODUCTS ||--|| INVENTORY : tracks
    SALES_ORDERS ||--o| APPROVAL_REQUESTS : requires
```

See the [full ER diagram source](docs/database/er-diagram.mmd), [database design](docs/database/database-design.md) and [architecture decisions](docs/architecture/decisions.md).

## Development and testing

Use Python 3.13, Node.js 22 and MySQL 8. The [setup guide](docs/development/setup.md) covers dependencies and the isolated `sales_inventory_test` schema. Run each command from the indicated directory.

| Directory | Command | Purpose |
| --- | --- | --- |
| `backend/` | `python -m uvicorn app.main:app --reload` | Run the API on port 8000. |
| `backend/` | `python -m app.worker` | Process email in a separate terminal. |
| `frontend/` | `npm run dev` | Run Vite on port 5173 with API proxying. |
| `backend/` | `python -m pytest` | Test permissions, transactions, stock and email. |
| `frontend/` | `npm run lint` / `npm test` / `npm run build` | Check React code and produce the production bundle. |
| Repository root | `.\verify-browser.ps1` | Run Playwright on Windows using port 8011 after building the UI. |

The local assessment run passed **25 backend tests, 12 frontend tests and one end-to-end browser scenario**. The browser scenario covers stock receipt, approval, dispatch, delivery, rejection and customer checkout.

## Repository guide

| Path | Contents |
| --- | --- |
| [frontend/src](frontend/src/) | React screens, dashboards, product viewer and checkout |
| [backend/app](backend/app/) | API routes, authentication, order logic and email worker |
| [backend/alembic](backend/alembic/) | Versioned MySQL migrations |
| [backend/tests](backend/tests/) and [frontend/e2e](frontend/e2e/) | Integration and browser tests |
| [docs](docs/) | Design, API, setup, testing and operations guides |

## Deployment status

The application has been verified locally. Public hosting, production secrets, backups and monitoring still require configuration. The [deployment guide](docs/deployment/deployment.md) covers HTTPS with Caddy and Docker Compose.

[Original project specification](docs/project-specification.md) · [Contributor guide](AGENTS.md) · [Author on GitHub](https://github.com/Selvassuben45)
