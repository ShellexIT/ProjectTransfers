@REM This file is just to have a simple way to run the windows PowerShell script
@echo off
setlocal

REM Runs the PowerShell script from this same directory
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-prod.ps1"

endlocal