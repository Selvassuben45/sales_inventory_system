# Development setup

The [project specification](../project-specification.md) defines the implementation phases. Use Python 3.13, Node 22, npm and MySQL 8. Create sales_inventory_db and sales_inventory_test with utf8mb4 and grant the local development account schema privileges on these two databases only. Keep test and production accounts separate.

## Windows PowerShell: first-time setup

```powershell
# From the directory containing your checkout
cd sales-inventory-system

# Backend environment
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip

```

Create the root environment file:

```powershell
if (-not (Test-Path ..\.env)) { Copy-Item ..\.env.example ..\.env }
```

Configure secrets and database settings locally. Do not commit `.env`.

## Verify application database connectivity

Use the host, port, user and schema from your local configuration. The example prompts for the password. Use a dedicated application account.

```powershell
mysql --protocol=TCP -h 127.0.0.1 -P 3306 -u sales_app -p sales_inventory_db -e "SELECT DATABASE(), CURRENT_USER(), VERSION(), 1;"
```

Confirm the intended schema and account appear and the final value is 1. A running service alone does not verify access. Use a separate database for integration tests.

## Start the applications

Run from `backend` with the virtual environment active.

```powershell
pip install -r requirements.txt
alembic upgrade head
python -m app.bootstrap
uvicorn app.main:app --reload
```

In a separate terminal, run the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

## Local services

- MySQL service must be running.
- Backend and frontend use separate terminals.
- Keep the backend virtual environment activated in the backend terminal.
- Do not activate the Python environment in the frontend terminal.

## Troubleshooting

- If PowerShell blocks virtual environment activation, use an appropriate process-scoped execution policy or activate through the Python environment's activation script according to your machine policy.
- If MySQL connection fails, verify the Windows MySQL service, database name, username, password, port, and that the application user has database privileges.
- If port 8000 or 5173 is occupied, stop the other process or configure a different port consistently.

## Accounts and local operation

After upgrading existing installations with Alembic, run `python -m app.demo_visuals` only on a local development database that already contains the six Demo Office products. It fills empty presentation fields for matching demo names and SKUs and upgrades the original Travel Mouse sample specifications to include Bluetooth, its USB adapter and a built-in rechargeable battery. It does not create orders or modify prices.

Bootstrap prompts for the initial password on an empty database. Set ADMIN_EMAIL beforehand to replace admin@example.org. Run bootstrap before accepting registrations. Sign in as Admin, create a category and product, then use Inventory → Adjust to receive stock. Public registration creates a Customer account. Admins create Sales accounts through Users. An Admin can grant Manager access in Users → Roles. Sign in separately as Sales to create customers and orders.

For the combined interface run `npm run build` in frontend, then `uvicorn app.web:app --port 8000` in backend. Start `python -m app.worker` in another backend terminal. On Windows the root script `./start-local.ps1` starts both processes and reuses an existing project MySQL directory if present. Local process IDs and logs are under `.local/`. Check those IDs against the running processes before stopping them. Keep this directory private and out of Git.

## Checks

On this Windows checkout, after preparing the test database with Pytest and building the UI, run `./verify-browser.ps1` from the repository root. It starts the combined server against local `sales_inventory_test` on port 8011, runs Playwright, then stops that test server. The application on port 8000 stays independent.

To refresh the [physical data dictionary](../database/columns.md), run `python -m app.dictionary` from backend after updating mappings. Review the result alongside the migration and run `alembic check`.

Run `python -m pytest` from backend after installing dependencies. It migrates and populates sales_inventory_test. Never point tests at a production server. Run `npm run lint`, `npm test` and `npm run build` from frontend. For Playwright install Chromium with `npx playwright install chromium`. Start the combined server against sales_inventory_test on port 8011 with CORS_ORIGINS=http://127.0.0.1:8011 in a separate terminal, then run `npm run e2e`. The CI workflow shows the full sequence.
## Optional Google login and email delivery

Password sign-in remains available. Create a Google Identity Services web client and register the exact origin used to open Stockroom, including the port. Set `GOOGLE_CLIENT_ID` in the root `.env`, then restart the API. The official Google button appears on the sign-in page. First sign-in at /shop with a verified Gmail or Google Workspace address creates a Customer account. Staff must already have an Admin-created user. Existing users keep their roles and inactive accounts remain blocked. Google-created accounts use Google to sign in.

The worker runs separately with `python -m app.worker` in `backend/`. Development without `SMTP_HOST` writes previews under `.local/mail/`. For delivery configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_TLS`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM` locally and restart the worker. Use a STARTTLS endpoint. Test with a controlled mailbox before enabling delivery. Google login does not grant mailbox access.


## Delivery map

Enable Maps JavaScript API and Routes API in a billing-enabled Cloud project. Restrict a separate browser key to those APIs and approved web referrers such as `http://localhost:8000/*`. Save `VITE_GOOGLE_MAPS_API_KEY` in `frontend/.env.local` and rebuild the frontend. Vite exposes browser keys to visitors. Never use a server secret here.

The route loads on demand. Opening Google Maps sends the destination address and Chennai origin to Google. The preview simulates a lorry on a driving route. It cannot account for truck restrictions or locate a live vehicle. The courier ETA is independent of the estimated drive time. Without a key, enter a distance for a local simulation.


## Approval email demonstration

On Windows, run setup-gmail.cmd from the project root after setting SMTP_USER and SMTP_FROM to the same Gmail mailbox. Enter the app password only at the hidden prompt. The script verifies STARTTLS authentication before saving settings to the ignored .env file. Restart the mail worker after a successful configuration. Existing PREVIEW events are never replayed.

From backend, run `python -m pytest -s tests/test_approval_mail.py` to capture two approval requests and both decisions over loopback SMTP using the isolated test database. For an explicitly authorized live demonstration run `python tests/demo_gmail.py --send-to-self`. This sends four labeled messages to the configured Gmail sender. Run without a concurrent worker on the test database. Verify inbox receipt separately from SMTP acceptance.
