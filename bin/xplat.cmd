@echo off
setlocal
set "SCRIPT_DIR=%~dp0"

where pwsh.exe >nul 2>&1
if %ERRORLEVEL%==0 (
  pwsh.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%xplat.ps1" %*
  exit /b %ERRORLEVEL%
)

where powershell.exe >nul 2>&1
if %ERRORLEVEL%==0 (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%xplat.ps1" %*
  exit /b %ERRORLEVEL%
)

where node.exe >nul 2>&1
if %ERRORLEVEL%==0 (
  if /i "%~1"=="tui" (
    shift
    node.exe "%SCRIPT_DIR%..\scripts\tui.mjs" %*
    exit /b %ERRORLEVEL%
  )
  if /i "%~1"=="test" (
    shift
    node.exe "%SCRIPT_DIR%..\scripts\test.mjs" %*
    exit /b %ERRORLEVEL%
  )
  if /i "%~1"=="vm" (
    shift
    node.exe "%SCRIPT_DIR%..\scripts\vm.mjs" %*
    exit /b %ERRORLEVEL%
  )
  node.exe "%SCRIPT_DIR%..\scripts\vm.mjs" %*
  exit /b %ERRORLEVEL%
)

echo [xplat] ERROR: PowerShell and Node.js were not found on PATH. 1>&2
exit /b 1
