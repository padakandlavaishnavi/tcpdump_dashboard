# TCPDump Network Monitor Dashboard Launcher
Set-Location $PSScriptRoot
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  TCPDUMP NETWORK MONITOR DASHBOARD (Windows Edition)" -ForegroundColor Green
Write-Host "  Npcap + WinDump + FastAPI + React" -ForegroundColor White
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Starting server at http://127.0.0.1:8000 ..." -ForegroundColor Yellow
Start-Process "http://127.0.0.1:8000"
& "$PSScriptRoot\backend\venv\Scripts\python.exe" "$PSScriptRoot\backend\main.py"
