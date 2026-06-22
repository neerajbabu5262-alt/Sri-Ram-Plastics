@echo off
echo ============================================
echo   Sri Ram Plastics - One-time Setup
echo ============================================
echo.

set VENV=%LOCALAPPDATA%\ramplas-venv

if not exist "%VENV%\bin\python.exe" (
    echo Creating virtual environment...
    python -m venv "%VENV%"
    if errorlevel 1 (
        echo.
        echo ERROR: Could not create virtual environment.
        echo Try running this file as Administrator, or
        echo install Python from https://www.python.org/downloads/
        pause
        exit /b 1
    )
)

echo Installing Flask and dependencies...
"%VENV%\bin\pip.exe" install -r "%~dp0requirements.txt"
if errorlevel 1 (
    echo.
    echo ERROR: Installation failed.
    pause
    exit /b 1
)

echo.
echo ============================================
echo   Setup complete! Now double-click run.bat
echo ============================================
pause
