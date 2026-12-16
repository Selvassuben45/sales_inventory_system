# Data dictionary

Product presentation is optional. `products.image_key` selects a bundled illustration, shared across devices. `products.specifications` stores up to 500 characters of display text. Separate features with vertical bars. Neither value changes price, tax, inventory or historical order amounts.

See [physical columns and constraints](columns.md) for the mapped MySQL types, nullability, foreign keys, uniqueness and indexes.

This document describes the purpose and important rules for each table. The ER diagram is the visual relationship reference; this dictionary explains the business meaning.

| Table | Purpose | Important uniqueness / integrity |
|---|---|---|
| `users` | Login identity and account status | Unique normalized email |
| `sessions` | Infrastructure for renewable logins | Required user, unique refresh token hash, expiry and nullable revocation time |
| `roles` | Role catalogue | Unique role name |
| `user_roles` | User-role assignment | Composite PK `(user_id, role_id)` |
| `customers` | Customer contact records | Deactivate instead of deleting referenced history |
| `categories` | Product grouping | Unique category name, if names are globally unique |
| `products` | Product catalogue | Unique SKU, non-negative tax-exclusive unit price and non-negative percentage `tax_rate` |
| `inventory` | Current stock balance | Unique product ID; non-negative quantities |
| `inventory_movements` | Append-only stock change ledger | Signed on-hand and reserved deltas. Store the required manual adjustment reason in `notes`. |
| `sales_orders` | Totals, threshold and approval requirement at submission | Unique order number and unique pair `(created_by, idempotency_key)`. Store the normalized request hash. |
| `sales_order_items` | Snapshot unit price, percentage rate, rounded tax amount and tax-inclusive line total | Positive quantity, non-negative price and rate |
| `stock_reservations` | Per-order-line stock reservation | Unique order item in initial model |
| `approval_requests` | Manager decision | Unique order ID in initial model |
| `order_status_history` | Append-only order state changes | Indexed by order and creation time |
| `notifications` | In-app user notifications | Required recipient, nullable `order_id`. Index recipient/read/created time. |
| `outbox_events` | Durable asynchronous delivery work | Unique event ID; indexed by status/next attempt |
| `system_settings` | Singleton configuration | Seed ID 1, INR, threshold 50000.00. Update in place. |

## Audit columns

Every table includes:
- `created_at`: UTC timestamp of insertion.
- `created_by`: nullable FK to `users.id`.
- `updated_at`: nullable UTC timestamp of last modification.
- `updated_by`: nullable FK to `users.id`.

The `sales_orders.created_by` column is also the business owner/creator of the order; it serves as both the order's creator and the standard creation audit actor. Avoid adding a duplicate `created_by` column to the same table.
 
## Customer delivery and order tracking

The nullable unique foreign key `customers.account_id` links a CUSTOMER user to their checkout profile independently of who created the record. Legacy customers remain unlinked. Email matching never grants order access. Public signup grants CUSTOMER only. Admins create staff separately.

Customer address holds the building, street and locality. City, state and six-digit PIN are separate so a city alone cannot be used for dispatch. New customers require these fields and a ten-digit Indian phone with optional +91. Legacy rows remain readable.

Sales orders preserve the delivery name, phone, street, city, state and PIN in destination JSON at submission. Older orders capture this snapshot at dispatch. Shipment JSON records the courier, tracking reference, expected arrival, dispatch time, delivery time and stage. Times use UTC. The status history records each shipment milestone with actor and time. Sales status remains CONFIRMED so shipping cannot change revenue or consume stock a second time.
