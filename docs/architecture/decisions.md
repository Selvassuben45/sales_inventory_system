# Architecture decision records

## ADR-001: Modular monolith

**Status:** Accepted for initial version.

**Decision:** Build one FastAPI backend organized into business modules rather than separate microservices.

**Reason:** The project is an initial product with a shared transactional domain. A modular monolith reduces deployment and operational complexity while keeping code boundaries clear.

**Trade-off:** Modules share a deployment lifecycle and database. Boundaries must be enforced in code to avoid a tightly coupled codebase.

## ADR-002: Reserve stock at order submission

**Status:** Accepted.

**Decision:** Reserve available stock when an order is submitted, including orders waiting for manager approval.

**Reason:** Prevent two pending orders from promising the same units.

**Trade-off:** Reservations need release on rejection/cancellation and should eventually support expiry for abandoned pending orders.

## ADR-003: Transactional outbox for email

**Status:** Accepted.

**Decision:** Persist notification events in the same transaction as the business change; send them asynchronously after commit.

**Reason:** Avoid losing an email event when the database commit succeeds but the email provider is unavailable.

**Trade-off:** Delivery is retryable and effectively at-least-once; consumers need idempotency.

## ADR-004: Audit columns

**Status:** Accepted.

**Decision:** All application tables include `created_at`, `created_by`, `updated_at`, and `updated_by`. Timestamps use UTC and microsecond precision. User references are nullable for system/bootstrap activity.

**Reason:** Consistent record-level traceability.

**Trade-off:** Audit fields identify the creator and last updater, not every historical edit. Append-only ledgers and status history preserve important business events.

## ADR-005 — Renewable sessions

Accepted. Add an audited `sessions` infrastructure table alongside the 16 business tables. Per-login records allow renewal and logout on one device without invalidating other sessions. Store refresh token hashes only.

## ADR-006 — Pricing and approvals

Accepted. Prices exclude tax. Round each line's tax half-up to paise before summing. Snapshot each rate, price and tax amount. Snapshot the threshold and approval requirement from the single settings row so later edits cannot change an existing order.

Managers and Admins decide pending requests. Self-approval is forbidden. Only the creator or an Admin may cancel a pending order with a reason. Serialize competing decisions on the order row to avoid double consumption or release.

## ADR-007 — Submission retries

Accepted. Scope each order retry key to the authenticated creator. Compare normalized request hashes to distinguish a retry from conflicting reuse. Enforce uniqueness in MySQL so simultaneous requests cannot create two committed orders.

## ADR-008 — Migration dependencies

Phase 5 owns stock balance operations. Phase 6 creates order headers and items before reservations, then supplies the approval, notification and outbox tables needed for atomic submission. Phases 7 and 8 add decision handling and delivery respectively. The worker reads committed rows from the same database.
