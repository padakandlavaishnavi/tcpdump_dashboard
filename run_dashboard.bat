@echo off
title TCPDump Network Monitor Dashboard
cd /d "%~dp0"
echo ========================================================
echo   TCPDUMP NETWORK MONITOR DASHBOARD (Windows Edition)
echo   Powered by Npcap, WinDump, FastAPI, and React
echo ========================================================
echo.
echo Starting FastAPI Backend + React Dashboard on http://127.0.0.1:8000 ...
start http://127.0.0.1:8000
call backend\venv\Scripts\python.exe backend\main.py
pause
