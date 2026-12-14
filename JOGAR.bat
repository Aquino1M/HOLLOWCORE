@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title HOLLOWCORE - GRUPO AQUINO (CO-OP 4 JOGADORES)

set "BASE_DIR=%~dp0"
set "GAME_DIR=%BASE_DIR%game"
set "COOP_SERVER=%BASE_DIR%launcher\coop_server.js"

if not exist "%GAME_DIR%\index.html" (
  echo [ERRO] Nao foi possivel encontrar index.html em:
  echo %GAME_DIR%
  pause
  exit /b 1
)

:: Encontra automaticamente uma porta livre a partir de 8080
set "PORT=8080"
:findport
netstat -ano -p TCP | findstr /R /C:":%PORT% .*LISTENING" >nul 2>&1
if %errorlevel%==0 (
  set /a PORT+=1
  if !PORT! LSS 8120 goto :findport
)

set "URL=http://127.0.0.1:%PORT%"

echo ==================================================
echo   HOLLOWCORE - GRUPO AQUINO (CO-OP ATE 4 AMIGOS)
echo   Servidor local + WebSocket: %URL%
echo   Feche esta janela para encerrar o servidor.
echo ==================================================
echo.

:: Abre o navegador apos 1 segundo em paralelo (sem aspas escapadas para o cmd.exe)
start "" /b cmd /c "timeout /t 1 /nobreak >nul & start %URL%"

where node >nul 2>&1
if %errorlevel%==0 (
  if exist "%COOP_SERVER%" (
    node "%COOP_SERVER%" %PORT%
    goto :end
  )
)

cd /d "%GAME_DIR%"

where python >nul 2>&1
if %errorlevel%==0 (
  echo [AVISO] Node.js nao encontrado - iniciando modo solo via Python.
  python -m http.server %PORT% --bind 127.0.0.1
  goto :end
)

where py >nul 2>&1
if %errorlevel%==0 (
  py -3 -m http.server %PORT% --bind 127.0.0.1
  goto :end
)

echo [ERRO] Node.js ou Python nao encontrado no PATH.
pause

:end
