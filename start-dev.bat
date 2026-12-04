@echo off
REM Starts the API (port 5000) and the React client (port 5173) in two windows.
cd /d "%~dp0"
start "Job Tracker API" cmd /k "cd /d "%~dp0server" && npm run dev"
start "Job Tracker Client" cmd /k "cd /d "%~dp0client" && npm run dev"
timeout /t 4 >nul
start "" http://localhost:5173
