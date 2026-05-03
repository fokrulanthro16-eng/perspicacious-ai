@echo off
title PERSPICACIOUS — Hybrid Vision Intelligence

echo ============================================
echo  PERSPICACIOUS - Starting All Services
echo ============================================

:: Pull Ollama models if not present
echo [1/3] Checking Ollama models...
ollama list 2>nul | findstr "llama3.2-vision" >nul || (
    echo Pulling llama3.2-vision...
    ollama pull llama3.2-vision
)
ollama list 2>nul | findstr "hermes3" >nul || (
    echo Pulling hermes3...
    ollama pull hermes3
)

:: Start Backend
echo [2/3] Starting Backend on :8000...
start "PERSPICACIOUS Backend" cmd /k "cd /d D:\AI\perspicacious-ai\backend && set TEMP=D:\AI\temp && set TMP=D:\AI\temp && .venv\Scripts\uvicorn.exe main:app --reload --port 8000 --host 0.0.0.0"

:: Wait for backend
timeout /t 4 /nobreak >nul

:: Start Frontend
echo [3/3] Starting Frontend on :3000...
start "PERSPICACIOUS Frontend" cmd /k "cd /d D:\AI\perspicacious-ai\frontend && npm run dev"

echo.
echo ============================================
echo  PERSPICACIOUS is starting up!
echo  Backend:   http://localhost:8000
echo  Frontend:  http://localhost:3000
echo  WebSocket: ws://localhost:8000/ws
echo ============================================
pause
