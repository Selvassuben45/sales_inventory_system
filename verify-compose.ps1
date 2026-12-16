$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    $project = 'stockroom-check-18021'
    function Invoke-StockroomCompose {
        docker compose -p $project --env-file .local/compose.env @args
        if ($LASTEXITCODE) { throw "Compose check failed during $($args[0])" }
    }
    if (!(Test-Path .local/compose.env)) {
        New-Item -ItemType Directory -Force .local | Out-Null
        @'
from pathlib import Path
from secrets import token_hex
with Path('.local/compose.env').open('x') as f:
    for k in ['MYSQL_PASSWORD','MYSQL_ROOT_PASSWORD','SECRET_KEY','ADMIN_PASSWORD']:
        print(k+'='+token_hex(32),file=f)
    print('WEB_PORT=18021\nCORS_ORIGINS=http://127.0.0.1:18021',file=f)
'@ | backend/.venv/Scripts/python.exe -
        if ($LASTEXITCODE) { throw 'Could not initialize the verification environment' }
    }
    Invoke-StockroomCompose config --quiet
    Invoke-StockroomCompose up -d --wait db
    Invoke-StockroomCompose run --rm --no-deps api alembic upgrade head
    Invoke-StockroomCompose run --rm --no-deps api alembic check
    $previousPassword = $env:ADMIN_PASSWORD
    try {
        $env:ADMIN_PASSWORD = (Get-Content .local/compose.env | Where-Object { $_ -like 'ADMIN_PASSWORD=*' }) -replace '^ADMIN_PASSWORD=',''
        Invoke-StockroomCompose run --rm --no-deps -e ADMIN_PASSWORD api python -m app.bootstrap
    } finally { $env:ADMIN_PASSWORD = $previousPassword }
    Invoke-StockroomCompose up -d --wait api worker
    if (!(Invoke-RestMethod http://127.0.0.1:18021/health).database) { throw 'Database unavailable' }
    if ((Invoke-WebRequest http://127.0.0.1:18021/).StatusCode -ne 200) { throw 'Missing UI' }
    $restore = @'
set -eu
export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
schema="verify_$(date +%s)"
mysql -uroot -e "CREATE DATABASE $schema"
backup=$(mktemp)
mysqldump -uroot --single-transaction --no-tablespaces --set-gtid-purged=OFF sales_inventory_db > "$backup"
mysql -uroot "$schema" < "$backup"
test "$(mysql -uroot -N "$schema" -e 'SHOW TABLES' | wc -l)" -eq 18
test "$(mysql -uroot -N "$schema" -e 'SELECT COUNT(*) FROM roles')" -eq 3
test "$(mysql -uroot -N "$schema" -e 'SELECT COUNT(*) FROM users')" -ge 1
echo "Verified restored schema $schema with 17 application tables and Alembic metadata"
'@
    $restore.Replace("`r","") | docker compose -p $project --env-file .local/compose.env exec -T db sh
    if ($LASTEXITCODE) { throw 'Restore verification failed' }
    Invoke-StockroomCompose ps
    Invoke-StockroomCompose stop
} finally {
    Pop-Location
}
