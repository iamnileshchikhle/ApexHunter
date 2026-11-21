# ApexHunter One-Time Setup Script (Windows PowerShell)
# Usage: .\native-agent\setup.ps1

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
$EnvFile = Join-Path $BackendDir ".env"

Write-Host ""
Write-Host "=========================================" -ForegroundColor Green
Write-Host "  APEXHUNTER — One-Time Setup (Windows)" -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Green
Write-Host ""

Set-Location $BackendDir

# 1. Create virtual environment
if (-not (Test-Path $VenvPython)) {
    Write-Host "[1/5] Creating Python virtual environment (.venv)..." -ForegroundColor Cyan
    python -m venv .venv
} else {
    Write-Host "[1/5] Virtual environment (.venv) already exists." -ForegroundColor DarkGray
}

# 2. Install Python packages + Playwright Chromium
Write-Host "[2/5] Installing Python dependencies..." -ForegroundColor Cyan
& $VenvPython -m pip install --upgrade pip
& $VenvPython -m pip install -r requirements.txt

Write-Host "[3/5] Installing Playwright Chromium browser..." -ForegroundColor Cyan
& $VenvPython -m playwright install chromium

# 3. Create local folders
New-Item -ItemType Directory -Force -Path (Join-Path $BackendDir "data") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $BackendDir "sessions") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $BackendDir "proofs") | Out-Null

# 4. Configure GEMINI_API_KEY in backend/.env
Write-Host "[4/5] Configuring Gemini API Key..." -ForegroundColor Cyan
if (-not (Test-Path $EnvFile)) {
    $ApiKey = Read-Host "Paste your GEMINI_API_KEY (or press ENTER to set later in backend\.env)"
    if ([string]::IsNullOrWhiteSpace($ApiKey)) {
        Copy-Item (Join-Path $BackendDir ".env.example") $EnvFile
        Write-Host "Created backend\.env from template. Edit it before starting voice." -ForegroundColor Yellow
    } else {
        "GEMINI_API_KEY=$ApiKey`nSMTP_APP_PASSWORD=" | Set-Content -Path $EnvFile -Encoding UTF8
        Write-Host "Saved GEMINI_API_KEY to backend\.env (gitignored)." -ForegroundColor Green
    }
} else {
    Write-Host "backend\.env already exists. Skipping." -ForegroundColor DarkGray
}

# 5. Open Windows Firewall Port 8000 (best-effort if Administrator)
Write-Host "[5/5] Checking Windows Firewall rule for port 8000 (Tailscale/LAN)..." -ForegroundColor Cyan
$IsAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($IsAdmin) {
    $ExistingRule = Get-NetFirewallRule -DisplayName "ApexHunter Backend 8000" -ErrorAction SilentlyContinue
    if (-not $ExistingRule) {
        New-NetFirewallRule -DisplayName "ApexHunter Backend 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow | Out-Null
        Write-Host "Added Windows Firewall rule for port 8000." -ForegroundColor Green
    } else {
        Write-Host "Firewall rule already exists." -ForegroundColor DarkGray
    }
} else {
    Write-Host "Tip: If your phone cannot reach port 8000 over Tailscale, run PowerShell as Admin once:" -ForegroundColor Yellow
    Write-Host '  New-NetFirewallRule -DisplayName "ApexHunter Backend 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow' -ForegroundColor White
}

# Optional: Portal Login
Write-Host ""
$RunLogin = Read-Host "Log into Naukri, LinkedIn, Indeed & Cutshort now? (y/N)"
if ($RunLogin -match "^[Yy]$") {
    & $VenvPython connect_portals.py --all
}

Write-Host ""
Write-Host "Setup complete! Put your resume PDF at: native-agent\backend\data\resume.pdf" -ForegroundColor Green
Write-Host "Start ApexHunter anytime with: .\native-agent\start.ps1" -ForegroundColor Cyan
