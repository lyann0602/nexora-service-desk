#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -f .env ]]; then
  echo 'O arquivo .env já existe; ele não foi alterado.'
  exit 0
fi
python3 - <<'PY'
import secrets
from pathlib import Path
values={
 'POSTGRES_PASSWORD':secrets.token_hex(24),
 'JWT_SECRET':secrets.token_hex(40),
 'DEMO_PASSWORD':secrets.token_urlsafe(20),
}
Path('.env').write_text('\n'.join(f'{k}={v}' for k,v in values.items())+'\n')
try:Path('.env').chmod(0o600)
except OSError:pass
print('Arquivo .env criado com senhas aleatórias. Guarde a DEMO_PASSWORD com segurança.')
PY
