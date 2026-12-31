@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    echo Missing local environment. See docs\demo-app\README.md
    pause
    exit /b 1
)
".venv\Scripts\python.exe" -X utf8 -m demo_ui.phone_demo
if errorlevel 1 pause
