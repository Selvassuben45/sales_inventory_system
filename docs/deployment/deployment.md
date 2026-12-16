# Deployment and operations

## Local deployment verification

Run `./verify-compose.ps1` from the repository root in PowerShell with Docker Desktop running and Python installed in `backend/.venv`. It uses the Compose project `stockroom-check-18021`, port 18021, and separate generated settings in `.local/compose.env`. The verification stack keeps its own named volumes. After editing application code, rebuild the verification images with `docker compose -p stockroom-check-18021 --env-file .local/compose.env build api worker` before rerunning.

The check migrates and bootstraps its own database, checks the web service, and restores a logical dump to a timestamped schema in that same test database container. It verifies table count, roles and users. The test stack stops on success. This exercise does not schedule production backups or validate recovery from loss of the database host.

## Deployment configuration

From the root, create .env using .env.example. For Compose also set MYSQL_PASSWORD and MYSQL_ROOT_PASSWORD to distinct randomly generated URL-safe values. Set SECRET_KEY to a unique random secret. Use the intended HTTPS origin for CORS_ORIGINS, APP_ENV=production, and supply SMTP configuration for external delivery.

```sh
docker compose build
docker compose up -d db
docker compose run --rm api alembic upgrade head
docker compose run --rm api python -m app.bootstrap
docker compose up -d api worker
docker compose logs -f api worker
```

The API serves the compiled UI on loopback port 8000. Place a TLS reverse proxy in front for deployment. Keep MySQL private. Monitor /health, HTTP errors and the Admin outbox view. Failed deliveries retry with exponential backoff up to six attempts. The worker uses a stable Message-ID. Delivery is at least once and SMTP may duplicate a message after an interrupted acknowledgement.

With no SMTP host, development writes .eml files under .local/mail and records PREVIEW. Production requires SMTP. Set SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USER and SMTP_PASSWORD. STARTTLS is enabled by default.

Before migrating, take an encrypted backup using mysqldump --single-transaction and verify a restore into an isolated schema. Schedule backups and monitoring with the deployment provider. Retain the prior image and database snapshot for rollback. The local restore drill covers only the isolated Compose database. Hosted deployment and provider configuration remain separate.

## Public HTTPS deployment on a Docker host

Use a fresh server with Docker Compose, persistent storage, outbound Gmail SMTP on TCP 587 and a DNS record pointing at the server. Permit public HTTP and HTTPS, keep MySQL and port 8000 private. Use a dedicated production database and fresh secrets. Never upload the workstation .env or local database.

Copy .env.example to .env on the server with owner-only access. Configure the values above and set PUBLIC_HOST to the bare DNS name, CORS_ORIGINS to its exact https:// origin, and GOOGLE_CLIENT_ID to the web client ID. Register that HTTPS origin in Google Cloud. Start with an empty database and run from the repository root.

```sh
docker compose build
docker compose up -d --wait db
docker compose run --rm api alembic upgrade head
docker compose run --rm -e ADMIN_EMAIL=replace-with-your-address@example.org api python -m app.bootstrap
docker compose -f docker-compose.yml -f compose.https.yaml up -d --wait
```

Replace the example address before running bootstrap. Enter a new admin password at the private prompt. Caddy manages HTTPS certificates in the certificates volume. Verify /health, /shop, staff login and email delivery with consented recipients. Schedule encrypted off-host backups, test restores, and enable health monitoring before accepting live customer data.
