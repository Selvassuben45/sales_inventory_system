$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $python = (Resolve-Path 'backend/.venv/Scripts/python.exe').Path
    if (!(Test-Path 'frontend/dist/index.html')) { throw 'Run npm run build in frontend first.' }
    if (Get-NetTCPConnection -LocalPort 8011 -State Listen -ErrorAction SilentlyContinue) {
        throw 'The isolated browser test requires port 8011.'
    }
    $serverCode = @'
from dotenv import dotenv_values
from sqlalchemy.engine import make_url
import os, uvicorn
url = make_url(dotenv_values('../.env')['DATABASE_URL'])
if url.host not in ('localhost','127.0.0.1'):
    raise SystemExit('Browser tests require local MySQL')
os.environ['DATABASE_URL'] = url.set(database='sales_inventory_test').render_as_string(hide_password=False)
os.environ['CORS_ORIGINS'] = 'http://127.0.0.1:8011'
uvicorn.run('app.web:app', port=8011)
'@
    New-Item -ItemType Directory -Force .local | Out-Null
    $script = Join-Path $PWD '.local/test_server.py'
    Set-Content -LiteralPath $script -Value $serverCode
    $server = Start-Process $python -ArgumentList '-c "import runpy;runpy.run_path(''../.local/test_server.py'')"' -WorkingDirectory "$PWD/backend" -PassThru -WindowStyle Hidden -RedirectStandardError "$PWD/.local/browser-server.log"
    try {
        for ($attempt=0; $attempt -lt 60; $attempt++) {
            if ($server.HasExited) { throw 'Test server failed. Check .local/browser-server.log' }
            try { if ((Invoke-RestMethod http://127.0.0.1:8011/health).database) {break} } catch {}
            Start-Sleep 1
        }
        if ($attempt -eq 60) {throw 'Test server timeout'}
        Set-Location frontend
        node node_modules/@playwright/test/cli.js test --reporter=line
        if ($LASTEXITCODE) {throw 'Browser workflow failed'}
    } finally {
        if (!$server.HasExited) {
            Get-CimInstance Win32_Process -Filter "ParentProcessId=$($server.Id)" | Where-Object Name -eq 'python.exe' | ForEach-Object { Stop-Process -Id $_.ProcessId }
            if (!$server.HasExited) { $server.Kill() }
        }
    }
} finally {
    Pop-Location
}
