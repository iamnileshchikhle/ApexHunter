#!/usr/bin/env bash
# ApexHunter One-Time Setup Script (macOS / Linux / Windows Git Bash)
# Usage: bash native-agent/setup.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"

cd "$BACKEND_DIR"

echo ""
echo "========================================="
echo "  APEXHUNTER — One-Time Setup"
echo "========================================="
echo ""

# Pick Python executable
if command -v python3 >/dev/null 2>&1; then
  SYS_PY="python3"
else
  SYS_PY="python"
fi

# 1. Create venv
if [ ! -d ".venv" ]; then
  echo "[1/4] Creating Python virtual environment (.venv)..."
  "$SYS_PY" -m venv .venv
else
  echo "[1/4] Virtual environment (.venv) already exists."
fi

# Resolve venv python across Windows Git Bash vs macOS/Linux
if [ -f ".venv/Scripts/python.exe" ]; then
  VENV_PY=".venv/Scripts/python.exe"
else
  VENV_PY=".venv/bin/python"
fi

# 2. Install deps + Chromium
echo "[2/4] Installing Python dependencies..."
"$VENV_PY" -m pip install --upgrade pip
"$VENV_PY" -m pip install -r requirements.txt

echo "[3/4] Installing Playwright Chromium browser..."
"$VENV_PY" -m playwright install chromium

mkdir -p data sessions proofs

# 3. Configure .env
echo "[4/4] Configuring Gemini API Key..."
if [ ! -f ".env" ]; then
  read -r -p "Paste your GEMINI_API_KEY (or press ENTER to set later in backend/.env): " API_KEY
  if [ -z "$API_KEY" ]; then
    cp .env.example .env
    echo "Created backend/.env from template."
  else
    printf "GEMINI_API_KEY=%s\nSMTP_APP_PASSWORD=\n" "$API_KEY" > .env
    echo "Saved GEMINI_API_KEY to backend/.env (gitignored)."
  fi
else
  echo "backend/.env already exists. Skipping."
fi

echo ""
read -r -p "Log into Naukri, LinkedIn, Indeed & Cutshort now? (y/N): " RUN_LOGIN
if [[ "$RUN_LOGIN" =~ ^[Yy]$ ]]; then
  "$VENV_PY" connect_portals.py --all
fi

echo ""
echo "Setup complete! Put your resume PDF at: native-agent/backend/data/resume.pdf"
echo "Start ApexHunter anytime with: bash native-agent/start.sh"
