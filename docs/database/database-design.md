# Database design

## Conventions

- Engine: MySQL InnoDB.
- Character set: `utf8mb4`.
- Internal primary keys: `BIGINT AUTO_INCREMENT` unless a join table uses a composite key.
- Money: `DECIMAL(12,2)` in MySQL and `Decimal` in Python; never binary floating point.
- Timestamps: `DATETIME(6)` stored as UTC. Application code must use timezone-aware UTC values and normalize before persistence because MySQL `DATETIME` itself does not store a timezone.
- Boolean: `BOOLEAN`/`TINYINT(1)`.
- Use foreign keys, unique constraints, check constraints where supported, and indexes based on actual query patterns.

## Standard audit fields

Every application table includes:

| Field | Type | Creation behavior | Update behavior |
|---|---|---|---|
| `created_at` | `DATETIME(6) NOT NULL` | Set once on insert | Never changed |
| `created_by` | `BIGINT NULL` FK to `users.id` | Authenticated actor; NULL for bootstrap/system | Never changed |
| `updated_at` | `DATETIME(6) NULL` | NULL on insert | Set on every update |
| `updated_by` | `BIGINT NULL` FK to `users.id` | NULL on insert | Set to authenticated actor |

`created_by` and `updated_by` use `ON DELETE RESTRICT`. User accounts referenced by business history should be deactivated rather than deleted. The initial administrator may have NULL `created_by`.

The service layer must set `updated_at` and `updated_by` together. SQLAlchemy `onupdate` alone cannot identify the actor. Bulk SQL updates must not bypass audit handling.

Append-only tables such as `inventory_movements` and `order_status_history` still contain all four fields, but normal application behavior does not update their historical rows.

## Tables

1. `users`: identity, unique email, password hash, active flag, optional last login.
2. `roles`: unique role name (`SALES`, `MANAGER`, `ADMIN`).
3. `user_roles`: many-to-many association; composite PK `(user_id, role_id)`.
4. `customers`: customer contact and address details; deactivate rather than delete historical customers.
5. `categories`: product categories.
6. `products`: SKU, name, category, current selling price, active flag.
7. `inventory`: one row per product; on-hand and reserved quantities.
8. `inventory_movements`: append-only stock ledger with on-hand and reserved deltas, type, reference, actor, timestamp and notes. Require a reason in notes for manual adjustments.
9. `sales_orders`: order header, customer, creator, totals, status, approval requirement.
10. `sales_order_items`: product, quantity, order-time unit price and line total.
11. `stock_reservations`: one reservation per order item in the initial model; quantity and status (`RESERVED`, `RELEASED`, `CONSUMED`).
12. `approval_requests`: one approval request per order in the initial model; decision, decider, decision time, rejection reason.
13. `order_status_history`: append-only status transition history.
14. `notifications`: in-app notification for a recipient, optionally related to an order.
15. `outbox_events`: durable asynchronous event records, payload, status, attempts, retry time, sent time, unique event ID.
16. `system_settings`: configurable approval threshold and currency.

## Infrastructure and constraints

The 16 business tables share the database with one infrastructure table, `sessions`. Each session belongs to a user. Store a unique refresh token hash, expiry, nullable revocation time and all four audit fields. Reject expired or revoked sessions and inactive users. Rotate the hash atomically on renewal and revoke the session on logout.

- Use a single `system_settings` row with primary key constrained to 1. Seed INR and 50000.00 through Alembic. Update the row in place. Fail submission if configuration is missing.
- Copy the threshold and `requires_approval` result to the order. Later configuration changes apply only to new submissions.
- Require an authenticated creator and a nonempty idempotency key on every order. Enforce a composite unique constraint on `(created_by, idempotency_key)`. Store a hash of the validated customer and line inputs, excluding server-derived data. On a concurrent duplicate, roll back the losing transaction before reading the winning order. Never replay stock or notification writes.
- Store percentage rates as `DECIMAL(9,4)` and monetary values as `DECIMAL(12,2)`. Require a rate on each product, including explicit zero. Snapshot the rate, tax-exclusive price and rounded tax amount per order item.

## Relationships

- `roles` and `users` are many-to-many through `user_roles`.
- One category has many products.
- Each product has one inventory balance row.
- One customer has many sales orders.
- One user can create many orders.
- One order has many order items.
- One product can appear in many order items.
- One order can have zero or one approval request in the initial version.
- One order has many status history rows.
- One order item has zero or one stock reservation in the initial version.
- One product has many inventory movement rows.
- One user can receive many notifications.

## Important integrity rules

- `users.email`, `products.sku`, `sales_orders.order_number`, and role names are unique.
- Product and order-item prices are non-negative.
- Order item quantity is positive.
- Inventory on-hand and reserved quantities are non-negative; reserved cannot exceed on-hand.
- Available stock is `quantity_on_hand - quantity_reserved`.
- `sales_order_items.unit_price` is a historical price snapshot. Do not recalculate old orders from the current product price.
- Backend calculates totals using Decimal. The browser's submitted totals are ignored.
- Approval is required when `total_amount > approval_threshold`; exactly equal to the threshold does not require approval under the initial rule.
- Order state transitions are validated by the service layer.
- A manager cannot approve their own order.
- Approval, reservation consumption/release, order status, audit history, and outbox event writes must be transactionally consistent where applicable.

## Inventory movement convention

Store two signed deltas:
- `quantity_delta_on_hand`
- `quantity_delta_reserved`

Examples for a 3-unit order:
- Reserve: on-hand delta `0`, reserved delta `+3`.
- Approve/consume: on-hand delta `-3`, reserved delta `-3`.
- Reject/release: on-hand delta `0`, reserved delta `-3`.

The inventory balance and movement ledger must be updated in the same transaction. Periodic reconciliation can compare the current balance to the ledger.

## Approval lifecycle

Initial order statuses:
- `PENDING_APPROVAL`
- `CONFIRMED`
- `REJECTED`
- `CANCELLED`

Orders below or equal to the threshold can become `CONFIRMED` immediately after successful reservation. Orders above the threshold enter `PENDING_APPROVAL`. Manager approval consumes the reservation and confirms the order in one transaction. Rejection releases the reservation and marks the order rejected.

### Competing decisions and cancellation

Managers and Admins may decide pending requests. Never allow self-approval. The order creator or an Admin may cancel only a pending order with a nonblank reason.

Lock the order, then its approval request, then inventory rows in ascending product ID order. Recheck state under lock. If another action has completed, return 409 without changing stock. Cancellation closes the request as `CANCELLED`, releases each reservation once, records release movements and writes the reason to `order_status_history.comments` in the same transaction. Preserve the original order creator.

## Important implementation note

This is the logical design baseline. Physical column definitions, indexes, delete behavior, and migration constraints will be finalized in SQLAlchemy models and reviewed through Alembic migrations and tests. Do not create the production schema by manually running ad hoc table SQL.
