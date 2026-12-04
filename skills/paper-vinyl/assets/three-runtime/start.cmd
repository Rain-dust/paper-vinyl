@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 goto usepython
py -3 serve.py
goto finish
:usepython
python serve.py
:finish
if errorlevel 1 pause
