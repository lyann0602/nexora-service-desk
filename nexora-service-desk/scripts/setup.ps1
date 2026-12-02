$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (Test-Path '.env') { Write-Host '.env já existe; nenhuma alteração realizada.'; exit 0 }
function New-RandomHex([int]$Count) {
  $bytes = New-Object byte[] $Count
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  return [System.BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}
@(
  "POSTGRES_PASSWORD=$(New-RandomHex 24)"
  "JWT_SECRET=$(New-RandomHex 40)"
  "DEMO_PASSWORD=$(New-RandomHex 16)"
) | Set-Content -Encoding ascii '.env'
Write-Host '.env criado com credenciais aleatórias. Consulte DEMO_PASSWORD para entrar.'
