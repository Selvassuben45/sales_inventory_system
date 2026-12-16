# API contract

All endpoints are versioned under `/api/v1`. Inspect /docs or /openapi.json for route parameters and request schemas. Monetary fields are decimal strings. Authentication uses HTTP-only cookies. Errors include detail and request_id. Catalogue lists accept q, offset and limit (maximum 500).

## Authentication

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/signup` | Register a customer |
| POST | `/auth/customer/login` | Authenticate a customer |
| POST | `/auth/login` | Authenticate a staff member |
| POST | `/auth/google` | Verify a Google credential. Pass customer=true for the store. |
| POST | `/auth/refresh` | Refresh session/access |
| POST | `/auth/logout` | End session |
| GET | `/auth/me` | Current authenticated user |

Public registration and first-time Google sign-in assign CUSTOMER only. Administrators create staff using POST /users. One email belongs to one portal.

## Customer store

All shop endpoints require the CUSTOMER role. Staff endpoints reject customer sessions.

- GET /shop/products returns active listings, categories, GST, prices and availability.
- POST /shop/preview quotes items with product_id and quantity.
- POST /shop/orders accepts items and delivery (name, phone, address, city, state and pin_code). Reuse the Idempotency-Key header only for identical retries. The server derives ownership from the session.
- GET /shop/orders and GET /shop/orders/{id} return the shopper’s purchases and tracking timeline. Requests for another buyer’s order return 404.

## Products and categories

Product creation and updates accept optional `image_key` and `specifications`. Use `laptop`, `mini-pc`, `monitor`, `dock`, `keyboard` or `mouse` for the bundled image. Pass null to clear either field. Specs are plain text up to 500 characters with `|` between features. Orders still accept only product IDs and quantities for line items.

- `POST /products`
- `GET /products`
- `GET /products/{product_id}`
- `PATCH /products/{product_id}`
- `POST /categories`
- `GET /categories`

Product administration is restricted by role.

## Customers

- `POST /customers` requires name, phone (ten digits with optional +91), address (building and street, minimum eight characters), city, state and pin_code (six digits). Existing customers need complete details before ordering or dispatching legacy sales.
- `GET /customers`
- `GET /customers/{customer_id}`
- `PATCH /customers/{customer_id}`

## Inventory

- `GET /inventory`
- `GET /inventory/{product_id}`
- `POST /inventory/adjustments`
- `GET /inventory/movements`

Inventory adjustments require explicit permission and a reason.

## Orders

- `POST /orders`
- `POST /orders/preview` accepts an items array and returns current subtotal, tax, total and approval requirement. Submission recalculates the quote under stock locks.
- `GET /orders`
- `GET /orders/{order_id}`
- `POST /orders/{order_id}/cancel`
- `POST /orders/{order_id}/dispatch` accepts courier, tracking and a future expected_at with timezone. Managers and Admins can dispatch a confirmed order once.
- `POST /orders/{order_id}/deliver` records receipt after dispatch. Managers and Admins only. Both actions append to history and preserve confirmed sales and stock balances.
- `GET /products/{product_id}/orders` returns visible order lines with quantity, GST rate, total and order identifiers in descending placement order. Sales users see their own orders. Managers and Admins see team orders.

The server derives the acting user from authentication, fetches current product prices, calculates totals, applies the threshold, and reserves stock transactionally.

Require an `Idempotency-Key` header for `POST /orders`. The first successful submission returns 201. Reusing the key with identical validated input for the same creator returns the existing order (200). Changed input returns 409. Missing or blank keys return 422.

Prices exclude tax. Multiply quantity by unit price, then apply the product percentage and round tax half-up to paise per line. Add rounded tax to the line subtotal. Compare the sum of line totals with the configured threshold using strict greater-than. Ignore client-supplied rates and amounts.

Cancellation requires a JSON body such as `{"reason":"Customer withdrew order"}`. Reject missing or blank reasons with 422, callers other than the creator or an Admin with 403, and orders outside `PENDING_APPROVAL` with 409. Return the cancelled order on success (200).

## Approvals

- `GET /approvals/pending`
- `GET /approvals/{approval_id}`
- `POST /approvals/{approval_id}/approve`
- `POST /approvals/{approval_id}/reject`

Only authorized managers/admins can decide. A user cannot approve their own order. Only pending requests can be decided.

## Administration and history

- Admins manage accounts and roles through `GET /users`, `POST /users`, `PATCH /users/{user_id}`, `GET /roles` and `PUT /users/{user_id}/roles`.
- Admins maintain categories with `PATCH /categories/{category_id}` and the singleton configuration with `GET /settings` and `PATCH /settings`.
- `GET /orders/{order_id}/history` inherits order visibility. `GET /approvals/history` serves Managers and Admins.
- `GET /notifications` and `PATCH /notifications/{notification_id}/read` operate only on the authenticated recipient's records.

## Dashboard

Sales users see only their own orders. Managers and Admins see all orders. Inventory balances are shared across authenticated roles.

| Route | Response |
| --- | --- |
| `/dashboard/summary` | Sales and inventory summaries plus the eight most recent visible orders |
| `/dashboard/sales` | Confirmed sales as a decimal string, visible order count, pending count and counts by status |
| `/dashboard/inventory` | Units on hand, reserved and available, plus balances with at most five available units |
| `/dashboard/approvals` | Manager and Admin only. Pending count and totals by decision |

- `GET /dashboard/summary`
- `GET /dashboard/sales`
- `GET /dashboard/inventory`
- `GET /dashboard/approvals`

## HTTP status conventions

- `200`: successful read or action with response body.
- `201`: resource created.
- `204`: successful operation with no response body.
- `400`: malformed or invalid operation outside schema validation.
- `401`: missing or invalid authentication.
- `403`: authenticated but not permitted.
- `404`: resource not found.
- `409`: state conflict, duplicate operation, or insufficient stock.
- `422`: request schema validation failure.
- `500`: unexpected server failure; do not expose stack traces or secrets.

Use consistent error response shapes and request IDs for troubleshooting.

## Admin controls

- PATCH /users/{id} accepts is_active. Deactivation requires a nonblank reason up to 500 characters and revokes all sessions. GET /users returns deactivated_at (UTC), deactivated_by (display name) and deactivation_reason for the latest deactivation, including after reactivation. Migration a0526a398167 stores the actor ID on users.
- GET /outbox returns delivery issues for the dashboard. GET /outbox/history returns all stored messages newest first, including local previews. The UI filters creation dates in India time. Earlier failure reasons may be unavailable.
- POST /outbox/{id}/retry locks a FAILED event and returns 202 when queued. Other states return 409. Each manual request permits one attempt and preserves the original payload and cumulative attempts. The worker records a sanitized last_error and the most recent manual_by actor ID on outbox_events. Check for prior delivery before retrying after an SMTP timeout.
