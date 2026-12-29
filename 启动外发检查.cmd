@echo off
cd /d "%~dp0Review"
py -3.12 -s server.py
if errorlevel 1 pause
