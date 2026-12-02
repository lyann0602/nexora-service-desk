#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo 'Nexora Service Desk — inicialização local no Docker'
if [[ ! -f .env ]]; then
  echo 'Gerando .env com credenciais aleatórias locais...'
  bash scripts/setup.sh
fi
docker compose up -d --build
docker compose ps
echo 'Acesse http://localhost:8080 (ou a porta NEXORA_PORT configurada no .env).'
echo 'Para login, consulte DEMO_PASSWORD no .env local. Nunca publique esse arquivo.'
