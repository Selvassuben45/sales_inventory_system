#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${CODESPACE_NAME:?Run this inside GitHub Codespaces}"
domain=${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}
umask 077
mkdir -p .local
file=.local/assessment.env
if [[ ! -f "$file" ]]; then
  tmp=$(mktemp .local/init.XXXXXX)
  for key in MYSQL_PASSWORD MYSQL_ROOT_PASSWORD SECRET_KEY ADMIN_PASSWORD SALES_PASSWORD MANAGER_PASSWORD; do
    printf '%s=%s\n' "$key" "$(openssl rand -hex 24)" >> "$tmp"
  done
  mv "$tmp" "$file"
fi
set -a
source "$file"
set +a
export CORS_ORIGINS="https://${CODESPACE_NAME}-8000.${domain}"
export APP_ENV=development WEB_PORT=8000 SMTP_HOST='' SMTP_USER='' SMTP_PASSWORD='' GOOGLE_CLIENT_ID=''
export SMTP_FROM=orders@example.org
stack=(docker compose -p stockroom-assessment --env-file "$file" -f docker-compose.yml)
"${stack[@]}" up -d --wait db
"${stack[@]}" build api worker
"${stack[@]}" run --rm -T api alembic upgrade head
"${stack[@]}" run --rm -T -e ADMIN_PASSWORD -e SALES_PASSWORD -e MANAGER_PASSWORD api python - < .devcontainer/seed.py
"${stack[@]}" up -d --wait api worker
curl -fsS http://127.0.0.1:8000/health
printf '\nStockroom ready at %s\n' "$CORS_ORIGINS"
