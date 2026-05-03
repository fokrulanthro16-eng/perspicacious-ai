# PERSPICACIOUS — Start Backend
$env:TEMP = "D:\AI\temp"
$env:TMP = "D:\AI\temp"
$env:PYTHONPYCACHEPREFIX = "D:\AI\pycache"

Write-Host "Starting PERSPICACIOUS Backend..." -ForegroundColor Cyan
Set-Location "D:\AI\perspicacious-ai\backend"
& "D:\AI\perspicacious-ai\backend\.venv\Scripts\uvicorn.exe" main:app --reload --port 8000 --host 0.0.0.0
