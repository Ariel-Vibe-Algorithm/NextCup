@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    echo Missing local environment. See docs\demo-app\README.md
    pause
    exit /b 1
)
curl.exe --noproxy "*" --silent --fail --max-time 2 http://127.0.0.1:8517/_stcore/health >nul 2>&1
if not errorlevel 1 (
    start "" "http://127.0.0.1:8517/"
    exit /b 0
)
".venv\Scripts\python.exe" -m streamlit run app.py --server.address 127.0.0.1 --server.port 8517 --browser.serverAddress 127.0.0.1 --server.headless false
if errorlevel 1 pause
