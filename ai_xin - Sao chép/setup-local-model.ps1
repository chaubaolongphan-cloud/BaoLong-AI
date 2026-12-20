$ErrorActionPreference = 'Stop'
$ollamaCommand = Get-Command ollama -ErrorAction SilentlyContinue
if ($ollamaCommand) {
  $ollamaPath = $ollamaCommand.Source
} else {
  $ollamaPath = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'
  if (-not (Test-Path -LiteralPath $ollamaPath)) { throw 'Ollama was not found. Install it, then open a new PowerShell window.' }
}
Write-Host 'Downloading Qwen3.8 27B. This needs internet and about 18 GB.' -ForegroundColor Cyan
& $ollamaPath pull qwen3.8:27b
if ($LASTEXITCODE -ne 0) { Write-Host 'Model download failed. Check internet and free disk space.' -ForegroundColor Red; exit $LASTEXITCODE }
Write-Host 'Model is ready. Run start-luna.ps1 to open LUNA.' -ForegroundColor Green
