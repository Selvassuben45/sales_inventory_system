@echo off
cd /d "%~dp0backend"
".venv\Scripts\python.exe" -m app.setup_gmail
pause
