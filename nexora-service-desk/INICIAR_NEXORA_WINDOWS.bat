@echo off
setlocal
cd /d "%~dp0"
title NEXORA SERVICE DESK - MVP Docker Local

echo =========================================================
echo    NEXORA SERVICE DESK - ITIL 4 - AMBIENTE LOCAL
echo =========================================================
where docker >nul 2>&1
if errorlevel 1 (
  echo ERRO: Docker nao encontrado. Instale e abra o Docker Desktop.
  pause
  exit /b 1
)
docker info >nul 2>&1
if errorlevel 1 (
  echo ERRO: Docker Desktop nao esta pronto. Abra-o e tente novamente.
  pause
  exit /b 1
)
if not exist ".env" (
  echo.
  echo Gerando credenciais de uso LOCAL em .env (fora do Git)...
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\setup.ps1"
  if errorlevel 1 (
    echo ERRO: nao foi possivel gerar o arquivo .env.
    pause
    exit /b 1
  )
)
echo.
echo Construindo e iniciando web, api e PostgreSQL...
docker compose up -d --build
if errorlevel 1 (
  echo.
  echo ERRO: execute docker compose logs --tail=100 para diagnostico.
  pause
  exit /b 1
)
echo.
docker compose ps
echo.
echo Acesse http://localhost:8080 (se alterar NEXORA_PORT, use a nova porta).
echo.
echo Login: selecione uma conta academica na tela.
echo Senha: abra .env no seu computador e consulte DEMO_PASSWORD.
echo NAO publique nem mostre esse arquivo em transmissao ao vivo.
echo.
pause
