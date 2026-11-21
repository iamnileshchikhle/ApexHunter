#!/usr/bin/env bash
# ApexHunter One-Command Backend Launcher (macOS / Linux / Windows Git Bash)
# Usage: bash native-agent/start.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"

cd "$BACKEND_DIR"

if [ -f ".venv/Scripts/python.exe" ]; then
  VENV_PY=".venv/Scripts/python.exe"
elif [ -f ".venv/bin/python" ]; then
  VENV_PY=".venv/bin/python"
else
  echo "Virtual environment not found. Run: bash native-agent/setup.sh"
  exit 1
fi

TAILSCALE_IP=""
if command -v tailscale >/dev/null 2>&1; then
  TAILSCALE_IP="$(tailscale ip -4 2>/dev/null | head -n 1 || true)"
elif [ -f "/c/Program Files/Tailscale/tailscale.exe" ]; then
  TAILSCALE_IP="$("/c/Program Files/Tailscale/tailscale.exe" ip -4 2>/dev/null | head -n 1 || true)"
fi

echo ""
echo "========================================="
echo "  APEXHUNTER — Voice & Agent Bridge"
echo "========================================="
echo "  Local URL:     http://localhost:8000/api/health"
if [ -n "$TAILSCALE_IP" ]; then
  echo "  Phone URL:     http://${TAILSCALE_IP}:8000"
  echo "  Phone Health:  http://${TAILSCALE_IP}:8000/api/health"
else
  echo "  Tailscale:     Not detected (install Tailscale for phone access)"
fi
echo "========================================="
echo ""

"$VENV_PY" -m uvicorn voice_bridge:app --host 0.0.0.0 --port 8000
