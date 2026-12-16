$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$py=(Resolve-Path backend/.venv/Scripts/python.exe).Path
if (!(Test-Path frontend/dist/index.html)) { throw 'Build frontend with npm run build first.' }
if ((Test-Path .local/mysql) -and !(Get-NetTCPConnection -LocalPort 33316 -State Listen -ErrorAction SilentlyContinue)) {
 Start-Process mysqld -WindowStyle Hidden -ArgumentList "--no-defaults --datadir=`"$PWD\.local\mysql`" --port=33316 --bind-address=127.0.0.1 --mysqlx=OFF"
 Start-Sleep 5
}
if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 8000 already in use' }
New-Item -ItemType Directory -Force .local | Out-Null
$api=Start-Process $py -WorkingDirectory "$PWD/backend" -WindowStyle Hidden -ArgumentList '-m uvicorn app.web:app --port 8000' -PassThru -RedirectStandardError "$PWD/.local/api.log"
for ($i=0; $i -lt 30; $i++) {
 if ($api.HasExited) { throw 'Check .local/api.log' }
 try { if ((Invoke-RestMethod http://127.0.0.1:8000/health).database) { break } } catch {}
 Start-Sleep 1
}
if ($i -eq 30) { throw 'Database health check failed' }
$worker=Start-Process $py -WorkingDirectory "$PWD/backend" -WindowStyle Hidden -ArgumentList '-m app.worker' -PassThru -RedirectStandardError "$PWD/.local/worker.log"
@($api.Id,$worker.Id) | Set-Content .local/processes.txt
Write-Output 'Ready at http://127.0.0.1:8000'
