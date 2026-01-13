# This file is just used to run the production docker compose setup on Windows
# run-prod.ps1
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# Move to the folder where this script is located (so relative compose files work)
Set-Location -Path $PSScriptRoot

docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile win up --build -d

Write-Host "Done."