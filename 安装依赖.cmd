@echo off
setlocal
cd /d "%~dp0"
py -3.12 -s -m pip install --only-binary=:all: --target Studio\lib -r requirements.txt
if errorlevel 1 (
 echo Installation failed. Check Python 3.12 and your network connection.
 pause
 exit /b 1
)
echo Ready. Run the Director launcher.
pause
