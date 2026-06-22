@echo off
set VENV=%LOCALAPPDATA%\ramplas-venv

if not exist "%VENV%\bin\python.exe" (
    echo Virtual environment not found. Running setup first...
    call "%~dp0setup.bat"
)

echo.
echo Starting Sri Ram Plastics website...
echo Open your browser at: http://localhost:5000
echo Press Ctrl+C to stop the server.
echo.

cd /d "%~dp0"
"%VENV%\bin\python.exe" app.py
pause
