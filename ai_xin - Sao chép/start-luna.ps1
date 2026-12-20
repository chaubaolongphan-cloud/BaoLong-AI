$ErrorActionPreference = 'Stop'
$nodeCommand = Get-Command node -ErrorAction Stop
Set-Location -LiteralPath $PSScriptRoot
Write-Host 'LUNA is available at http://127.0.0.1:8765/' -ForegroundColor Green
Write-Host 'For local AI, start Ollama and pull qwen3.8:27b if needed.' -ForegroundColor Cyan
Write-Host 'Keep this PowerShell window open. Press Ctrl+C to stop the server.'
& $nodeCommand.Source .\serve-local.js
