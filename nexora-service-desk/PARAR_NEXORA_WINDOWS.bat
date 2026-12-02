@echo off
cd /d "%~dp0"
echo Parando os conteineres do Nexora (sem apagar o banco)...
docker compose down
pause
