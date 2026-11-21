# ApexHunter One-Command Backend Launcher (Windows PowerShell)
# Usage: .\native-agent\start.ps1

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Host "Virtual environment not found. Run .\native-agent\setup.ps1 first." -ForegroundColor Red
    exit 1
}

Set-Location $BackendDir

# Detect Tailscale IP if installed
$TailscaleExe = "C:\Program Files\Tailscale\tailscale.exe"
$TailscaleIp = $null
if (Test-Path $TailscaleExe) {
    try {
        $TailscaleIp = (& $TailscaleExe ip -4 2>$null | Select-Object -First 1).Trim()
    } catch {}
}

Write-Host ""
Write-Host "=========================================" -ForegroundColor Green
Write-Host "  APEXHUNTER — Voice & Agent Bridge" -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Green
Write-Host "  Local URL:     http://localhost:8000/api/health" -ForegroundColor Cyan
if ($TailscaleIp) {
    Write-Host "  Phone URL:     http://${TailscaleIp}:8000" -ForegroundColor Green
    Write-Host "  Phone Health:  http://${TailscaleIp}:8000/api/health" -ForegroundColor Green
} else {
    Write-Host "  Tailscale:     Not detected (install Tailscale for phone access)" -ForegroundColor Yellow
}
Write-Host "=========================================" -ForegroundColor Green
Write-Host ""

& $VenvPython -m uvicorn voice_bridge:app --host 0.0.0.0 --port 8000
