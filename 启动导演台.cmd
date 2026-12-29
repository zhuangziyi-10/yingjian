@echo off
setlocal
cd /d "%~dp0Studio"
title Director V0.1
set PYTHONUTF8=1
echo Starting Director V0.1 ...
echo Keep this window open while editing. Press Ctrl+C here to stop.
py -3.12 -s server.py
if errorlevel 1 (
 echo Failed to start Director. Check Python 3.12 and the project directory.
 pause
)
