# Test plan

## Executable coverage

- `backend/tests/test_forms.py` checks invalid names, contact data, prices, threshold precision, passwords, role sets, order quantities and rejection reasons.
- `frontend/src/Validation.test.jsx` checks input constraints and combined demand across repeated product lines.

## Manager dashboard check

Use the local demo Manager account to open Overview. Compare the confirmed revenue with confirmed orders only. The date filter uses order creation time. Check Today, Yesterday and a custom range spanning local midnight. Both endpoints are inclusive. The overview queue, recent orders, approval counts and charts should match the selected order dates. Stock and administration remain current. The Approvals page still lists all pending requests. The sales chart ranks the five largest customer totals and stock bars show the six products with the fewest available units.

Review a pending order and verify its tax, total and line quantities. Approval reduces on-hand and reserved quantities together. Rejection requires a reason and releases the reservation without reducing physical stock. Both actions are final. Use the isolated browser tests when the demo queue should remain unchanged.

## Other automated checks

- `backend/tests/test_flow.py` checks migrations, order pricing and boundaries, rollback after flush, stock races, decisions, reporting visibility, notification ownership and retries on MySQL.
- `backend/tests/test_login.py` checks public signup, renewal, logout and independent logins.
- `backend/tests/test_mail.py` uses temporary preview files and a mocked SMTP connection. External delivery requires a separate provider check.
- `frontend/src/Reports.test.jsx` and `Forms.test.jsx` cover registration, role-specific data and product balances.
- `frontend/e2e/workflow.e2e.js` uses separate Admin and Sales browsers and verifies details, tax preview, approval, rejection and stock balances. Run `./verify-browser.ps1` as described in the setup guide.

The scenarios below include planned coverage. A passing run does not certify every scenario on the list.

## Backend unit tests

- Password hashing and verification.
- Role/permission checks.
- Order total calculation with Decimal.
- Approval threshold boundary: below, exactly equal, and above INR 50,000.
- Valid and invalid order state transitions.
- Reservation/release/consume calculations.

## Backend integration tests

- Verify refresh rotation, logout, expiry, deactivation and isolation between sessions.
- Two distinct lines of INR 0.10 at 5% each produce INR 0.01 tax each and INR 0.22 total. Check that the threshold comparison includes tax.
- Change settings after submission. Verify the stored threshold and pending decision remain unchanged.
- Submit identical requests concurrently with one creator and key. Assert one order, one set of movements and one set of events. Verify changed input returns 409 and another creator can independently reuse the key.

- Signup always creates a Sales role, never a client-selected Admin role.
- Login rejects incorrect password and inactive accounts.
- Sales users cannot access manager/admin operations.
- Managers cannot approve their own orders.
- Admins can approve or reject pending requests but cannot approve their own orders.
- Only the creator or an Admin can cancel a pending order. Check blank reasons, unrelated users, confirmed orders and repeated cancellation.
- Race cancellation against approval using separate MySQL transactions. Exactly one succeeds. Verify the final status, request, reservation, ledger and history agree.
- Combine lines with different product tax rates. Verify that order tax equals the sum of rounded line taxes and that later price changes leave historical orders unchanged.
- Repeated approval/rejection is rejected.
- Insufficient stock prevents order submission.
- Two concurrent orders cannot reserve more than available stock.
- Failed order transaction rolls back order, items, reservations, movements, and outbox records.
- Approval consumes reserved stock exactly once.
- Rejection/cancellation releases reserved stock exactly once.
- Audit fields are populated correctly.

## Frontend tests

- Login/signup form validation.
- Protected route behavior.
- Role-aware navigation.
- Product/customer/order form behavior.
- Approval decision interactions.
- Error, loading, and empty states.

## End-to-end scenarios

1. Sales user signs in and creates a below-threshold order.
2. Sales user creates an above-threshold order; stock is reserved and manager is notified.
3. Manager approves; reservation is consumed and sales user is notified.
4. Manager rejects; reservation is released and rejection reason is visible.
5. A user without permission attempts a protected API action.
6. Email provider failure causes an outbox retry without losing the business transaction.

