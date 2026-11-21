# ApexHunter — Voice Job Agent, Dynamic CTC Engine & Mobile Companion

Everything lives in one repository — no ZIP extraction or manual file copying required.

```
.
├── src/ & server.ts           # Web Dashboard (Live Voice + Google-Grounded Job Hunt)
└── native-agent/
    ├── setup.ps1 / start.ps1  # 1-command Windows setup & launcher
    ├── setup.sh  / start.sh   # 1-command macOS / Linux / Git Bash setup & launcher
    ├── backend/               # Self-hosted FastAPI + Playwright + Dynamic CTC engine
    └── mobile/                # Ready-to-build Expo React Native iOS/Android app
```

---

## Quick Start (2 Commands)

### 1. Run One-Time Setup
This creates the isolated Python `.venv`, installs dependencies (Windows Smart App Control safe — no unsigned DLLs), installs Chromium, asks once for your `GEMINI_API_KEY`, opens port `8000` (if Admin), and optionally connects your Naukri / LinkedIn / Indeed / Cutshort sessions.

- **Windows (PowerShell):**
  ```powershell
  .\native-agent\setup.ps1
  ```
- **Windows (Git Bash) / macOS / Linux:**
  ```bash
  bash native-agent/setup.sh
  ```

Place your resume PDF at `native-agent/backend/data/resume.pdf` and adjust your CTC guardrails in `native-agent/backend/config.yaml`.

### 2. Start the Agent Server
- **Windows (PowerShell):**
  ```powershell
  .\native-agent\start.ps1
  ```
- **Windows (Git Bash) / macOS / Linux:**
  ```bash
  bash native-agent/start.sh
  ```

It automatically detects your Tailscale IP and prints the exact URL to paste into the phone app.

---

## Optional: Build & Install the Mobile App (`native-agent/mobile`)

```bash
cd native-agent/mobile
npm install

# Android (Free permanent .apk via Expo EAS cloud)
npx eas-cli login
npm run build:android-apk

# iPhone (Mac + Xcode free sideload, or EAS cloud with Apple Developer account)
npm run build:ios
```

Once installed on your phone, paste the **Phone URL** printed by `start.ps1` / `start.sh` directly into the app's **PC Backend URL** box and tap **Save & Test Connection**.

---

## Optional: Run the Web Dashboard Locally

```bash
npm install
# Add GEMINI_API_KEY to .env
npm run dev
```
Open `http://localhost:3000`.
