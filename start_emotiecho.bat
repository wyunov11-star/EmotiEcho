@echo off
setlocal

REM ========================================
REM EmotiEcho Background Launcher
REM ========================================

set "PROJECT_DIR=%~dp0"
set "BACKEND_DIR=%PROJECT_DIR%backend"
set "PYTHON=%PROJECT_DIR%.EchoEnv\Scripts\python.exe"
set "FRONTEND_DIR=%PROJECT_DIR%frontend"
set "LOG_DIR=%PROJECT_DIR%logs"

if not exist "%PYTHON%" (
    echo [ERROR] Python virtual environment not found.
    exit /b 1
)

if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"

REM Start FastAPI backend if port 8000 is not occupied.
powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -FilePath '%PYTHON%' -ArgumentList '-m uvicorn app.main:app --host 127.0.0.1 --port 8000' -WorkingDirectory '%BACKEND_DIR%' -WindowStyle Hidden -RedirectStandardOutput '%LOG_DIR%\backend.log' -RedirectStandardError '%LOG_DIR%\backend-error.log' }"

REM Start frontend server if port 5500 is not occupied.
powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 5500 -State Listen -ErrorAction SilentlyContinue)) { Start-Process -FilePath '%PYTHON%' -ArgumentList '-m http.server 5500 --directory frontend' -WorkingDirectory '%PROJECT_DIR%' -WindowStyle Hidden -RedirectStandardOutput '%LOG_DIR%\frontend.log' -RedirectStandardError '%LOG_DIR%\frontend-error.log' }"

endlocal
