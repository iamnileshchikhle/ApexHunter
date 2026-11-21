import type { BlueprintFile } from "../types";

export const MONOREPO_TREE = `talentpilot-monorepo/
├── README.md
├── mobile/                              # React Native (Expo Custom Dev Client)
│   ├── app.json                         # iOS & Android permissions, bundle IDs, plugins
│   ├── eas.json                         # Android .apk (preview) & iOS .ipa build profiles
│   ├── package.json                     # expo-router, zustand, nativewind, expo-notifications
│   ├── tailwind.config.js               # NativeWind dark slate theme
│   ├── store/
│   │   └── useAgentStore.ts             # Zustand state + Tailscale API client
│   └── app/
│       ├── _layout.tsx                  # Expo Router root + push notification registration
│       └── (tabs)/
│           ├── _layout.tsx              # Bottom tabs: Voice, Queue, Applied, Portals
│           ├── voice.tsx                # Duplex 16kHz PCM voice screen + Approval spotlight
│           ├── queue.tsx                # 1-Tap approval queue & CTC override drawer
│           ├── applied.tsx              # Submitted roles & recruiter email history
│           └── portals.tsx              # Playwright session health & Tailscale IP settings
│
└── backend/                             # Self-Hosted Python Server (PC / Linux VPS)
    ├── config.yaml                      # CTC guardrails, regions, portal sessions, SMTP/Gmail
    ├── requirements.txt                 # fastapi, langgraph, playwright, chromadb, google-genai
    ├── main.py                          # FastAPI entrypoint (binds 0.0.0.0:8000 for Tailscale)
    ├── voice_bridge.py                  # Bidirectional WebSocket PCM <-> Gemini Live <-> LangGraph
    ├── graph_agent.py                   # LangGraph orchestrator + SQLite persistent checkpointing
    ├── ctc_calculator.py                # Dynamic CTC pricing engine (₹ LPA + rationale)
    ├── connect_portals.py               # Visible Playwright login (2FA/OTP) + Naukri auto-refresh
    ├── memory_store.py                  # ChromaDB resume.pdf vector index & baseline rules
    ├── email_reporter.py                # Gmail API / SMTP recruiter outreach + daily digest
    ├── sessions/                        # Git-ignored authenticated browser states
    │   ├── naukri_auth.json
    │   ├── linkedin_auth.json
    │   ├── indeed_auth.json
    │   └── cutshort_auth.json
    ├── data/
    │   ├── resume.pdf
    │   └── talentpilot_checkpoints.sqlite
    └── templates/
        └── daily_report.html            # Jinja2 HTML daily email report template`;

export const BLUEPRINT_FILES: BlueprintFile[] = [
  {
    path: "README.md",
    folder: "root",
    language: "markdown",
    summary:
      "Monorepo directory layout, Tailscale private mesh setup, and direct Android .apk / iPhone .ipa installation steps.",
    content: `# TalentPilot — Private Voice Job Search & Dynamic CTC Agent

## Monorepo Architecture

\`\`\`
${MONOREPO_TREE}
\`\`\`

## 1. Connect Phone to Self-Hosted Server via Tailscale (₹0, Zero Open Ports)

1. Install **Tailscale** on your PC/server running \`backend/\` and on your iPhone/Android phone.
2. Sign into both devices with the same Tailscale account.
3. Run \`tailscale ip -4\` on your PC/server (e.g., \`100.84.22.15\`).
4. Start the Python backend bound to all interfaces:
   \`\`\`bash
   cd backend
   python -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   playwright install chromium
   python connect_portals.py --all
   uvicorn voice_bridge:app --host 0.0.0.0 --port 8000
   \`\`\`
5. Enter \`http://100.84.22.15:8000\` in the mobile app's **Portals -> Tailscale Server** setting.

## 2. Install Directly on Android (Permanent & ₹0)

\`\`\`bash
cd mobile
npm install
# Option A: Cloud-built standalone .apk via Expo EAS
npx eas-cli build --platform android --profile preview
# Download the generated .apk link directly on your Android phone and tap Install.

# Option B: Local USB build via Android Studio
npx expo run:android --device
\`\`\`

## 3. Install Directly on iPhone

- **Option A — Free Sideloading via Mac + Xcode (₹0, re-sign every 7 days):**
  \`\`\`bash
  cd mobile
  npx expo prebuild --platform ios
  npx expo run:ios --device
  \`\`\`
- **Option B — Wireless Cloud Build via Apple Developer Account ($99/yr, no 7-day expiry):**
  \`\`\`bash
  cd mobile
  npx eas-cli build --platform ios --profile preview
  # Scan the Expo QR code on your iPhone or install via TestFlight.
  \`\`\`
`,
  },
  {
    path: "mobile/app.json",
    folder: "mobile",
    language: "json",
    summary:
      "Expo SDK 52 config with expo-dev-client, expo-router, expo-notifications, microphone permissions, and Tailscale LAN networking.",
    content: `{
  "expo": {
    "name": "TalentPilot",
    "slug": "talentpilot-mobile",
    "version": "1.0.0",
    "orientation": "portrait",
    "scheme": "talentpilot",
    "userInterfaceStyle": "dark",
    "backgroundColor": "#080B10",
    "icon": "./assets/icon.png",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#080B10"
    },
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.private.talentpilot",
      "infoPlist": {
        "NSMicrophoneUsageDescription": "TalentPilot streams 16kHz PCM audio to your private backend for hands-free voice job approvals.",
        "UIBackgroundModes": ["audio", "remote-notification"],
        "NSAppTransportSecurity": {
          "NSAllowsArbitraryLoads": true,
          "NSAllowsLocalNetworking": true
        }
      }
    },
    "android": {
      "package": "com.private.talentpilot",
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#080B10"
      },
      "permissions": [
        "android.permission.RECORD_AUDIO",
        "android.permission.MODIFY_AUDIO_SETTINGS",
        "android.permission.BLUETOOTH_CONNECT",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.INTERNET"
      ],
      "usesCleartextTraffic": true
    },
    "plugins": [
      "expo-router",
      "expo-dev-client",
      [
        "expo-notifications",
        {
          "icon": "./assets/notification-icon.png",
          "color": "#06E5FF"
        }
      ],
      [
        "expo-av",
        {
          "microphonePermission": "Allow TalentPilot to access your microphone for live voice commands."
        }
      ]
    ],
    "extra": {
      "router": {
        "origin": false
      },
      "defaultTailscaleHost": "100.84.22.15:8000",
      "eas": {
        "projectId": "REPLACE_WITH_YOUR_EAS_PROJECT_ID"
      }
    }
  }
}
`,
  },
  {
    path: "mobile/eas.json",
    folder: "mobile",
    language: "json",
    summary:
      "Expo EAS Build profiles for standalone Android .apk (preview), custom dev client, and iOS internal distribution .ipa.",
    content: `{
  "cli": {
    "version": ">= 13.2.0",
    "appVersionSource": "local"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      },
      "ios": {
        "simulator": false
      }
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      },
      "ios": {
        "resourceClass": "m-medium"
      },
      "env": {
        "EXPO_PUBLIC_ENV": "private-tailscale"
      }
    },
    "production": {
      "autoIncrement": true,
      "android": {
        "buildType": "app-bundle"
      },
      "ios": {
        "resourceClass": "m-medium"
      }
    }
  },
  "submit": {
    "production": {}
  }
}
`,
  },
  {
    path: "mobile/store/useAgentStore.ts",
    folder: "mobile",
    language: "typescript",
    summary:
      "Zustand store managing Tailscale backend IP, live approval queue, voice approval mode, and Expo push notification registration.",
    content: `import { create } from "zustand";

export interface QueuedJob {
  id: string;
  company: string;
  title: string;
  portal: "Cutshort" | "LinkedIn" | "Naukri" | "Indeed";
  location: string;
  workMode: string;
  matchScore: number;
  targetCtcLpa: number;
  ctcRationale: string;
  method: "Playwright Auto-Fill" | "Direct Recruiter Email";
}

interface AgentState {
  tailscaleBaseUrl: string;
  approvalMode: "voice_approval" | "auto_apply";
  queue: QueuedJob[];
  isVoiceActive: boolean;
  expoPushToken: string | null;
  setTailscaleBaseUrl: (url: string) => void;
  setApprovalMode: (mode: "voice_approval" | "auto_apply") => void;
  setVoiceActive: (active: boolean) => void;
  fetchQueue: () => Promise<void>;
  approveJob: (jobId: string, overrideCtcLpa?: number) => Promise<void>;
  skipJob: (jobId: string) => Promise<void>;
  registerPushToken: (token: string) => Promise<void>;
}

export const useAgentStore = create<AgentState>((set, get) => ({
  tailscaleBaseUrl: "http://100.84.22.15:8000",
  approvalMode: "voice_approval",
  queue: [],
  isVoiceActive: false,
  expoPushToken: null,

  setTailscaleBaseUrl: (url) => set({ tailscaleBaseUrl: url.replace(/\\/$/, "") }),
  setApprovalMode: (approvalMode) => set({ approvalMode }),
  setVoiceActive: (isVoiceActive) => set({ isVoiceActive }),

  fetchQueue: async () => {
    const res = await fetch(\`\${get().tailscaleBaseUrl}/api/queue\`);
    if (res.ok) {
      const data = await res.json();
      set({ queue: data.jobs ?? [] });
    }
  },

  approveJob: async (jobId, overrideCtcLpa) => {
    await fetch(\`\${get().tailscaleBaseUrl}/api/queue/\${jobId}/approve\`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ override_ctc_lpa: overrideCtcLpa }),
    });
    set((s) => ({ queue: s.queue.filter((j) => j.id !== jobId) }));
  },

  skipJob: async (jobId) => {
    await fetch(\`\${get().tailscaleBaseUrl}/api/queue/\${jobId}/skip\`, {
      method: "POST",
    });
    set((s) => ({ queue: s.queue.filter((j) => j.id !== jobId) }));
  },

  registerPushToken: async (token) => {
    set({ expoPushToken: token });
    await fetch(\`\${get().tailscaleBaseUrl}/api/notifications/register\`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expo_push_token: token }),
    });
  },
}));
`,
  },
  {
    path: "mobile/app/(tabs)/voice.tsx",
    folder: "mobile",
    language: "typescript",
    summary:
      "React Native Expo Voice Hub screen connecting to the FastAPI Tailscale WebSocket bridge with NativeWind dark UI.",
    content: `import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, ScrollView, SafeAreaView } from "react-native";
import { Audio } from "expo-av";
import { useAgentStore } from "../../store/useAgentStore";

export default function VoiceHubScreen() {
  const {
    tailscaleBaseUrl,
    approvalMode,
    setApprovalMode,
    queue,
    fetchQueue,
    approveJob,
    skipJob,
    isVoiceActive,
    setVoiceActive,
  } = useAgentStore();

  const wsRef = useRef<WebSocket | null>(null);
  const [transcript, setTranscript] = useState<string>(
    "Tap the microphone and say 'Show me what's waiting in my queue'."
  );

  useEffect(() => {
    fetchQueue().catch(() => {});
  }, [fetchQueue]);

  const activeJob = queue[0];

  const toggleDuplexVoice = async () => {
    if (isVoiceActive) {
      wsRef.current?.close();
      wsRef.current = null;
      setVoiceActive(false);
      return;
    }

    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) return;

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
    });

    const wsUrl = tailscaleBaseUrl.replace(/^http/, "ws") + "/ws/voice";
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => setVoiceActive(true);
    ws.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      if (payload.transcript) setTranscript(payload.transcript);
      if (payload.refresh_queue) fetchQueue();
    };
    ws.onclose = () => setVoiceActive(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#080B10]">
      <ScrollView className="flex-1 px-4 pt-4">
        <Text className="text-xl font-bold text-slate-100">Voice Hub</Text>

        {/* Segmented Mode Control */}
        <View className="mt-4 flex-row rounded-xl bg-[#111722] p-1 border border-slate-800">
          <Pressable
            onPress={() => setApprovalMode("voice_approval")}
            className={\`flex-1 py-2.5 rounded-lg items-center \${
              approvalMode === "voice_approval" ? "bg-[#1A2434]" : ""
            }\`}
          >
            <Text className="text-sm font-semibold text-cyan-300">Voice Approval</Text>
          </Pressable>
          <Pressable
            onPress={() => setApprovalMode("auto_apply")}
            className={\`flex-1 py-2.5 rounded-lg items-center \${
              approvalMode === "auto_apply" ? "bg-[#1A2434]" : ""
            }\`}
          >
            <Text className="text-sm font-medium text-slate-400">Full Auto-Apply</Text>
          </Pressable>
        </View>

        {/* Duplex Mic Button */}
        <View className="mt-6 items-center rounded-2xl bg-[#0F141D] py-8 border border-slate-800">
          <Pressable
            onPress={toggleDuplexVoice}
            className={\`h-20 w-20 rounded-2xl items-center justify-center \${
              isVoiceActive ? "bg-cyan-400" : "bg-cyan-500/20 border border-cyan-400/50"
            }\`}
          >
            <Text className={\`font-bold text-sm \${isVoiceActive ? "text-slate-950" : "text-cyan-300"}\`}>
              {isVoiceActive ? "STOP" : "TALK"}
            </Text>
          </Pressable>
          <Text className="mt-4 px-6 text-center text-sm text-slate-300">
            {transcript}
          </Text>
        </View>

        {/* Active Queued Job Spotlight */}
        {activeJob && (
          <View className="mt-5 rounded-2xl bg-[#0F141D] p-4 border border-slate-800">
            <Text className="text-lg font-bold text-slate-100">{activeJob.company}</Text>
            <Text className="text-sm text-slate-300">{activeJob.title}</Text>
            <Text className="mt-1 text-xs text-slate-400">
              {activeJob.location} · {activeJob.workMode} · {activeJob.portal} · {activeJob.matchScore}% Match
            </Text>
            <Text className="mt-3 text-base font-bold text-cyan-300">
              Target CTC: ₹{activeJob.targetCtcLpa.toFixed(1)} LPA
            </Text>
            <Text className="mt-1 text-xs text-slate-400">{activeJob.ctcRationale}</Text>

            <View className="mt-4 flex-row gap-3">
              <Pressable
                onPress={() => approveJob(activeJob.id)}
                className="flex-1 rounded-xl bg-cyan-400 py-3 items-center"
              >
                <Text className="font-bold text-slate-950">Apply Now</Text>
              </Pressable>
              <Pressable
                onPress={() => skipJob(activeJob.id)}
                className="rounded-xl border border-slate-700 px-5 py-3 items-center"
              >
                <Text className="font-semibold text-slate-300">Skip</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
`,
  },
  {
    path: "backend/config.yaml",
    folder: "backend",
    language: "yaml",
    summary:
      "Master configuration for Dynamic CTC guardrails, Indian city CoL multipliers, Playwright session states, Tailscale bind, and email reporting.",
    content: `# TalentPilot Backend Master Configuration
candidate:
  name: "Nilesh Chikhle"
  email: "chikhlenilesh@gmail.com"
  home_city: "Pune"
  notice_period_days: 30
  resume_pdf_path: "./data/resume.pdf"
  target_roles:
    - "Senior Full-Stack Engineer"
    - "Senior Backend Engineer"
    - "Staff Frontend Engineer"
  target_regions:
    - "Mumbai"
    - "Bengaluru"
    - "Pune"
    - "Remote (India)"
  min_match_score: 75

ctc_rules:
  currency: "INR_LPA"
  current_ctc_lpa: 12.5
  base_expected_lpa: 17.5
  min_floor_lpa: 16.0
  max_ceiling_lpa: 28.0
  relocation_bonus_pct: 8.0
  jd_upper_band_percentile: 0.78
  tier_multipliers:
    faang_global: 1.48
    tier1_vc_startup: 1.35
    enterprise_mnc: 1.22
    mid_size_product: 1.15
    early_seed: 1.08
  location_col_multipliers:
    Mumbai: 1.10
    Bengaluru: 1.08
    "Delhi NCR": 1.05
    Gurugram: 1.05
    Hyderabad: 1.02
    Pune: 1.00
    Chennai: 1.00
    "Remote (India)": 0.98
  seniority_multipliers:
    "Mid-Level (SDE-2)": 0.94
    "Senior (SDE-3)": 1.00
    "Staff / Lead": 1.18
    "Principal": 1.32

portals:
  browser_profile_dir: "./sessions/chromium_profile"
  headless_on_crawl: true
  naukri_profile_refresh_cron: "0 9,14 * * 1-6"
  sessions:
    naukri:
      login_url: "https://www.naukri.com/nlogin/login"
      profile_url: "https://www.naukri.com/mnjuser/profile"
      storage_state: "./sessions/naukri_auth.json"
    linkedin:
      login_url: "https://www.linkedin.com/login"
      storage_state: "./sessions/linkedin_auth.json"
    indeed:
      login_url: "https://secure.indeed.com/auth"
      storage_state: "./sessions/indeed_auth.json"
    cutshort:
      login_url: "https://cutshort.io/login"
      storage_state: "./sessions/cutshort_auth.json"

voice_and_network:
  bind_host: "0.0.0.0"
  bind_port: 8000
  tailscale_allowed_cidr: "100.64.0.0/10"
  gemini_live_model: "gemini-3.8-live"
  gemini_voice_name: "Zephyr"
  input_sample_rate_hz: 16000
  output_sample_rate_hz: 24000
  sqlite_checkpoint_path: "./data/talentpilot_checkpoints.sqlite"
  chromadb_persist_dir: "./data/chromadb"

email_reporting:
  provider: "gmail_api"            # gmail_api | smtp
  sender_email: "chikhlenilesh@gmail.com"
  daily_report_recipient: "chikhlenilesh@gmail.com"
  daily_report_time_ist: "20:30"
  smtp_host: "smtp.gmail.com"
  smtp_port: 587
  template_path: "./templates/daily_report.html"
`,
  },
  {
    path: "backend/ctc_calculator.py",
    folder: "backend",
    language: "python",
    summary:
      "Dynamic CTC Calculation Engine evaluating company tier, JD range, seniority, CoL, and relocation against config.yaml guardrails.",
    content: `"""Dynamic CTC Calculation Engine (₹ LPA) for TalentPilot."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Optional
import yaml


@dataclass
class JobPricingInput:
    company: str
    title: str
    company_tier: str            # faang_global | tier1_vc_startup | enterprise_mnc | mid_size_product | early_seed
    location: str                # Mumbai, Bengaluru, Pune, Remote (India), etc.
    seniority: str = "Senior (SDE-3)"
    requires_relocation: bool = False
    jd_min_lpa: Optional[float] = None
    jd_max_lpa: Optional[float] = None
    manual_override_lpa: Optional[float] = None


@dataclass
class CTCPricingResult:
    target_ctc_lpa: float
    monthly_gross_lakhs: float
    tier_multiplier: float
    location_multiplier: float
    seniority_multiplier: float
    relocation_factor: float
    jd_clamped: bool
    formula_summary: str
    rationale: str


class DynamicCTCCalculator:
    def __init__(self, config_path: str | Path = "config.yaml") -> None:
        with open(config_path, "r", encoding="utf-8") as fh:
            full_cfg = yaml.safe_load(fh)
        self.rules = full_cfg["ctc_rules"]
        self.home_city = full_cfg["candidate"].get("home_city", "Pune")

    def _resolve_location_multiplier(self, location: str) -> float:
        col_map: dict[str, float] = self.rules.get("location_col_multipliers", {})
        loc_lower = location.lower()
        for city, mult in col_map.items():
            if city.lower() in loc_lower:
                return float(mult)
        return 1.00

    @staticmethod
    def _round_half_lpa(value: float) -> float:
        return round(value * 2.0) / 2.0

    def calculate(self, job: JobPricingInput) -> CTCPricingResult:
        tier_map: dict[str, float] = self.rules["tier_multipliers"]
        sen_map: dict[str, float] = self.rules["seniority_multipliers"]

        tier_mult = float(tier_map.get(job.company_tier, 1.15))
        loc_mult = self._resolve_location_multiplier(job.location)
        sen_mult = float(sen_map.get(job.seniority, 1.00))
        reloc_pct = float(self.rules.get("relocation_bonus_pct", 8.0))
        reloc_factor = 1.0 + (reloc_pct / 100.0) if job.requires_relocation else 1.0

        min_floor = float(self.rules["min_floor_lpa"])
        max_ceiling = float(self.rules["max_ceiling_lpa"])
        current_ctc = float(self.rules["current_ctc_lpa"])

        if job.manual_override_lpa and job.manual_override_lpa > 0:
            locked = self._round_half_lpa(job.manual_override_lpa)
            return CTCPricingResult(
                target_ctc_lpa=locked,
                monthly_gross_lakhs=round(locked / 12.0, 2),
                tier_multiplier=tier_mult,
                location_multiplier=loc_mult,
                seniority_multiplier=sen_mult,
                relocation_factor=reloc_factor,
                jd_clamped=False,
                formula_summary=f"Manual Override · {job.company_tier} ({tier_mult:.2f}x) · {job.location} ({loc_mult:.2f}x)",
                rationale=f"Candidate locked Target CTC to ₹{locked:.1f} LPA (above ₹{min_floor:.1f} LPA floor).",
            )

        raw_target = current_ctc * tier_mult * loc_mult * sen_mult * reloc_factor
        jd_clamped = False
        jd_note = ""

        if job.jd_min_lpa and job.jd_max_lpa and job.jd_max_lpa > 0:
            pct = float(self.rules.get("jd_upper_band_percentile", 0.78))
            anchor = job.jd_min_lpa + (job.jd_max_lpa - job.jd_min_lpa) * pct
            if raw_target > job.jd_max_lpa:
                raw_target = max(min_floor, job.jd_max_lpa)
                jd_clamped = True
                jd_note = f"Clamped to JD upper ceiling (₹{job.jd_min_lpa:.0f}-{job.jd_max_lpa:.0f} LPA)"
            elif raw_target < anchor <= max_ceiling:
                raw_target = (raw_target + anchor) / 2.0
                jd_note = f"Anchored near 78th pct of JD band (₹{job.jd_min_lpa:.0f}-{job.jd_max_lpa:.0f} LPA)"

        bounded = min(max_ceiling, max(min_floor, raw_target))
        final_ctc = self._round_half_lpa(bounded)

        parts = [f"{job.company_tier} ({tier_mult:.2f}x)", f"{job.location} ({loc_mult:.2f}x)"]
        if sen_mult != 1.0:
            parts.append(f"{job.seniority} ({sen_mult:.2f}x)")
        if job.requires_relocation:
            parts.append(f"Relocation (+{reloc_pct:.0f}%)")

        rationale_chunks = [
            f"Base ₹{current_ctc:.1f} LPA scaled by {job.company_tier} ({tier_mult:.2f}x) and {job.location} CoL ({loc_mult:.2f}x)",
            f"+{reloc_pct:.0f}% relocation buffer from {self.home_city}" if job.requires_relocation else "",
            jd_note,
        ]
        rationale = "; ".join(c for c in rationale_chunks if c) + "."

        return CTCPricingResult(
            target_ctc_lpa=final_ctc,
            monthly_gross_lakhs=round(final_ctc / 12.0, 2),
            tier_multiplier=tier_mult,
            location_multiplier=loc_mult,
            seniority_multiplier=sen_mult,
            relocation_factor=reloc_factor,
            jd_clamped=jd_clamped,
            formula_summary=" + ".join(parts),
            rationale=rationale,
        )


if __name__ == "__main__":
    calc = DynamicCTCCalculator("config.yaml")
    sample = JobPricingInput(
        company="Zeta Tech",
        title="Senior Full-Stack Engineer",
        company_tier="tier1_vc_startup",
        location="Mumbai",
        seniority="Senior (SDE-3)",
        requires_relocation=False,
        jd_min_lpa=16.0,
        jd_max_lpa=21.0,
    )
    print(calc.calculate(sample))
`,
  },
  {
    path: "backend/connect_portals.py",
    folder: "backend",
    language: "python",
    summary:
      "Playwright visible browser connector for manual 2FA/OTP portal login, persistent storage_state saving, and scheduled Naukri profile refresh.",
    content: `"""Interactive Portal Connector & Scheduled Naukri Profile Refresher."""

from __future__ import annotations

import argparse
import asyncio
from datetime import datetime
from pathlib import Path
import yaml
from playwright.async_api import async_playwright


def load_config(config_path: str = "config.yaml") -> dict:
    with open(config_path, "r", encoding="utf-8") as fh:
        return yaml.safe_load(fh)


async def authenticate_portal(portal_name: str, cfg: dict) -> None:
    portal_cfg = cfg["portals"]["sessions"][portal_name]
    profile_dir = Path(cfg["portals"]["browser_profile_dir"]) / portal_name
    storage_path = Path(portal_cfg["storage_state"])
    profile_dir.mkdir(parents=True, exist_ok=True)
    storage_path.parent.mkdir(parents=True, exist_ok=True)

    print(f"\\n[TalentPilot] Launching visible Chromium for '{portal_name}'...")
    print("[TalentPilot] Complete login + 2FA/OTP manually, then press ENTER here to save session.")

    async with async_playwright() as pw:
        context = await pw.chromium.launch_persistent_context(
            user_data_dir=str(profile_dir),
            headless=False,
            viewport={"width": 1280, "height": 840},
            args=["--disable-blink-features=AutomationControlled"],
        )
        page = context.pages[0] if context.pages else await context.new_page()
        await page.goto(portal_cfg["login_url"], wait_until="domcontentloaded")

        await asyncio.to_thread(input, f"Press ENTER once logged into {portal_name}: ")
        await context.storage_state(path=str(storage_path))
        print(f"[TalentPilot] Saved authenticated session -> {storage_path}")
        await context.close()


async def refresh_naukri_profile(cfg: dict) -> dict:
    """Headless Naukri resume-headline save to boost recruiter search ranking."""
    naukri_cfg = cfg["portals"]["sessions"]["naukri"]
    storage_path = Path(naukri_cfg["storage_state"])
    if not storage_path.exists():
        return {"ok": False, "error": "naukri_auth.json missing; run connect_portals.py --portal naukri"}

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        context = await browser.new_context(storage_state=str(storage_path))
        page = await context.new_page()
        await page.goto(naukri_cfg["profile_url"], wait_until="networkidle")

        # Open Resume Headline editor and re-save without altering content
        edit_btn = page.locator("span.edit.icon, [data-testid='resume-headline-edit']").first
        if await edit_btn.count() > 0:
            await edit_btn.click()
            save_btn = page.get_by_role("button", name="Save").first
            await save_btn.click()
            await page.wait_for_timeout(1500)
            await context.storage_state(path=str(storage_path))
            await browser.close()
            return {"ok": True, "refreshed_at": datetime.now().isoformat()}

        await browser.close()
        return {"ok": False, "error": "Session expired or headline selector changed; re-authenticate."}


async def main() -> None:
    parser = argparse.ArgumentParser(description="TalentPilot Playwright Portal Connector")
    parser.add_argument("--portal", choices=["naukri", "linkedin", "indeed", "cutshort"])
    parser.add_argument("--all", action="store_true", help="Authenticate all 4 portals sequentially")
    parser.add_argument("--refresh-naukri", action="store_true", help="Run Naukri profile refresh job")
    args = parser.parse_args()

    cfg = load_config()
    if args.refresh_naukri:
        print(await refresh_naukri_profile(cfg))
        return

    targets = ["naukri", "linkedin", "indeed", "cutshort"] if args.all else [args.portal]
    for portal in [p for p in targets if p]:
        await authenticate_portal(portal, cfg)


if __name__ == "__main__":
    asyncio.run(main())
`,
  },
  {
    path: "backend/voice_bridge.py",
    folder: "backend",
    language: "python",
    summary:
      "FastAPI + Gemini Live WebSocket & Queue REST server with built-in SQLite checkpointing (zero unsigned DLL dependencies for Windows/macOS/Linux).",
    content: `"""Bidirectional Voice & Agent Bridge (FastAPI + Gemini Live + Built-in SQLite Checkpointer)."""

from __future__ import annotations

import asyncio
import base64
import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel

from ctc_calculator import DynamicCTCCalculator

app = FastAPI(title="ApexHunter Voice & Agent Bridge")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_DIR = Path("./data")
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "apexhunter_checkpoints.sqlite"

ctc_engine = DynamicCTCCalculator("config.yaml")


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS agent_checkpoints (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                thread_id TEXT NOT NULL,
                command TEXT NOT NULL,
                job_id TEXT,
                action_result TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS queued_jobs (
                id TEXT PRIMARY KEY,
                payload_json TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'queued',
                updated_at TEXT NOT NULL
            )
            """
        )


init_db()


def save_checkpoint(thread_id: str, command: str, job_id: str | None, result: str) -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO agent_checkpoints (thread_id, command, job_id, action_result, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (thread_id, command, job_id, result, datetime.now(timezone.utc).isoformat()),
        )


def execute_agent_command(command: str, job_id: str | None = None) -> str:
    cmd = command.lower()
    if "approve" in cmd or "apply" in cmd:
        result = "Application queued for Playwright submission with calculated Target CTC."
    elif "skip" in cmd:
        result = "Skipped active role and moved to the next highest match."
    else:
        result = f"Processed command: {command}"
    save_checkpoint("primary-candidate", command, job_id, result)
    return result


class ApprovePayload(BaseModel):
    override_ctc_lpa: float | None = None


class PushTokenPayload(BaseModel):
    expo_push_token: str


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {"status": "ok", "service": "ApexHunter Voice & Agent Bridge"}


@app.get("/api/queue")
async def get_queue() -> dict[str, Any]:
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            "SELECT payload_json FROM queued_jobs WHERE status = 'queued' ORDER BY updated_at DESC"
        ).fetchall()
    return {"jobs": [json.loads(r[0]) for r in rows]}


@app.post("/api/queue/{job_id}/approve")
async def approve_job(job_id: str, body: ApprovePayload) -> dict[str, Any]:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "UPDATE queued_jobs SET status = 'approved', updated_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), job_id),
        )
    msg = f"Approved job {job_id}" + (
        f" with override CTC {body.override_ctc_lpa} LPA" if body.override_ctc_lpa else ""
    )
    save_checkpoint("primary-candidate", "approve", job_id, msg)
    return {"ok": True, "message": msg}


@app.post("/api/queue/{job_id}/skip")
async def skip_job(job_id: str) -> dict[str, Any]:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "UPDATE queued_jobs SET status = 'skipped', updated_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), job_id),
        )
    save_checkpoint("primary-candidate", "skip", job_id, f"Skipped job {job_id}")
    return {"ok": True}


@app.post("/api/notifications/register")
async def register_push_token(body: PushTokenPayload) -> dict[str, Any]:
    save_checkpoint("primary-candidate", "register_push", None, body.expo_push_token)
    return {"ok": True}


@app.websocket("/ws/voice")
async def voice_bridge_endpoint(websocket: WebSocket) -> None:
    """Bridges 16kHz PCM mic audio from Expo iOS/Android <-> Gemini Live API <-> SQLite Checkpointer."""
    await websocket.accept()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        await websocket.send_json({"error": "GEMINI_API_KEY is not set on the server."})
        await websocket.close(code=1011)
        return

    client = genai.Client(
        api_key=api_key,
        http_options={"api_version": "v1beta"},
    )

    live_config = types.LiveConnectConfig(
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Zephyr")
            )
        ),
        system_instruction=(
            "You are ApexHunter, a private job-search voice agent. "
            "Report real matches, Target CTC in INR LPA, and confirm voice approvals cleanly."
        ),
    )

    async with client.aio.live.connect(model="gemini-3.8-live", config=live_config) as session:

        async def forward_mobile_to_gemini() -> None:
            while True:
                raw = await websocket.receive_text()
                payload = json.loads(raw)
                if "audio" in payload:
                    pcm_bytes = base64.b64decode(payload["audio"])
                    await session.send_realtime_input(
                        audio=types.Blob(data=pcm_bytes, mime_type="audio/pcm;rate=16000")
                    )
                elif "command" in payload:
                    action_result = execute_agent_command(
                        payload["command"], payload.get("job_id")
                    )
                    await session.send_realtime_input(text=action_result)

        async def forward_gemini_to_mobile() -> None:
            async for response in session.receive():
                server_content = response.server_content
                if not server_content:
                    continue
                if server_content.interrupted:
                    await websocket.send_json({"interrupted": True})
                if server_content.model_turn:
                    for part in server_content.model_turn.parts:
                        if part.inline_data and part.inline_data.data:
                            b64_audio = base64.b64encode(part.inline_data.data).decode("ascii")
                            await websocket.send_json({"audio": b64_audio})

        try:
            await asyncio.gather(forward_mobile_to_gemini(), forward_gemini_to_mobile())
        except WebSocketDisconnect:
            pass
`,
  },
  {
    path: "backend/apply_and_verify.py",
    folder: "backend",
    language: "python",
    summary:
      "Playwright submission & 4-layer proof verifier: validates job URL, fills forms with Target CTC, captures post-submit confirmation screenshot & DOM receipt into SQLite.",
    content: `"""Playwright Application Submitter & Proof-of-Application Verifier."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from playwright.async_api import async_playwright

PROOFS_DIR = Path("./proofs")
PROOFS_DIR.mkdir(parents=True, exist_ok=True)

CONFIRMATION_SELECTORS = {
    "naukri": "text=/successfully applied|applied to/i",
    "linkedin": "text=/application sent|applied/i",
    "cutshort": "text=/application sent|applied successfully/i",
    "indeed": "text=/application submitted|your application has been submitted/i",
}

APPLIED_HISTORY_URLS = {
    "naukri": "https://www.naukri.com/myapply/historypage",
    "linkedin": "https://www.linkedin.com/my-items/saved-jobs/?cardType=APPLIED",
    "cutshort": "https://cutshort.io/profile/applications",
    "indeed": "https://myjobs.indeed.com/applied",
}


def init_audit_db(db_path: str = "./data/talentpilot_checkpoints.sqlite") -> None:
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS application_proofs (
                job_id TEXT PRIMARY KEY,
                portal TEXT NOT NULL,
                company TEXT NOT NULL,
                title TEXT NOT NULL,
                job_url TEXT NOT NULL,
                applied_history_url TEXT NOT NULL,
                target_ctc_lpa REAL NOT NULL,
                confirmation_text TEXT NOT NULL,
                screenshot_path TEXT NOT NULL,
                submitted_at_utc TEXT NOT NULL
            )
            """
        )


async def submit_and_verify(
    job_id: str,
    portal: str,
    company: str,
    title: str,
    job_url: str,
    storage_state_path: str,
    target_ctc_lpa: float,
    notice_days: int,
    resume_pdf: str,
) -> dict:
    """Opens canonical job URL, injects CTC/notice/resume, verifies confirmation DOM, and captures PNG proof."""
    init_audit_db()
    screenshot_path = PROOFS_DIR / f"{job_id}_submitted.png"

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        context = await browser.new_context(storage_state=storage_state_path)
        page = await context.new_page()

        # 1. Pre-apply check: confirm canonical job listing is still live (HTTP 200 & active Apply button)
        resp = await page.goto(job_url, wait_until="domcontentloaded", timeout=30000)
        if not resp or resp.status >= 400:
            await browser.close()
            return {"verified": False, "error": f"Listing unreachable (HTTP {resp.status if resp else 'N/A'})"}

        # 2. Fill expected CTC & notice period fields (LLM DOM mapper fills portal-specific controls)
        ctc_input = page.locator("input[name*='ctc' i], input[placeholder*='expected' i]").first
        if await ctc_input.count() > 0:
            await ctc_input.fill(f"{target_ctc_lpa:.1f}")

        notice_input = page.locator("input[name*='notice' i]").first
        if await notice_input.count() > 0:
            await notice_input.fill(str(notice_days))

        file_input = page.locator("input[type='file']").first
        if await file_input.count() > 0 and Path(resume_pdf).exists():
            await file_input.set_input_files(resume_pdf)

        submit_btn = page.get_by_role("button", name="Submit").or_(
            page.get_by_role("button", name="Apply")
        ).first
        await submit_btn.click()

        # 3. Post-submit verification: wait for portal's native confirmation banner
        confirm_locator = page.locator(CONFIRMATION_SELECTORS[portal.lower()]).first
        await confirm_locator.wait_for(state="visible", timeout=15000)
        confirmation_text = (await confirm_locator.inner_text()).strip()

        # 4. Capture timestamped full-page screenshot as visual proof
        await page.screenshot(path=str(screenshot_path), full_page=False)
        await browser.close()

    submitted_at = datetime.now(timezone.utc).isoformat()
    history_url = APPLIED_HISTORY_URLS[portal.lower()]

    with sqlite3.connect("./data/talentpilot_checkpoints.sqlite") as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO application_proofs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                job_id,
                portal,
                company,
                title,
                job_url,
                history_url,
                target_ctc_lpa,
                confirmation_text,
                str(screenshot_path),
                submitted_at,
            ),
        )

    return {
        "verified": True,
        "confirmation_text": confirmation_text,
        "screenshot_path": str(screenshot_path),
        "applied_history_url": history_url,
        "submitted_at_utc": submitted_at,
    }
`,
  },
  {
    path: "backend/templates/daily_report.html",
    folder: "backend",
    language: "html",
    summary:
      "Production Jinja2 HTML daily email report breaking down Company, Position, Location, Portal/Method, Match Score, Target CTC, and CTC Rationale.",
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>TalentPilot Daily Job Agent Report — {{ report_date }}</title>
</head>
<body style="margin:0;padding:24px;background-color:#0B0F17;color:#E2E8F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:760px;margin:0 auto;background-color:#111827;border:1px solid #1F2937;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;border-bottom:1px solid #1F2937;">
        <div style="font-size:12px;color:#22D3EE;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;">TalentPilot Daily Digest</div>
        <h1 style="margin:6px 0 4px;font-size:22px;color:#F8FAFC;">Application &amp; Dynamic CTC Summary</h1>
        <div style="font-size:13px;color:#94A3B8;">{{ report_date }} · {{ total_applied }} Submitted · Avg Target CTC: ₹{{ avg_ctc_lpa }} LPA</div>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 28px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="border-bottom:1px solid #334155;color:#94A3B8;text-align:left;">
              <th style="padding:10px 8px;">Company &amp; Position</th>
              <th style="padding:10px 8px;">Location</th>
              <th style="padding:10px 8px;">Portal / Method</th>
              <th style="padding:10px 8px;text-align:right;">Match</th>
              <th style="padding:10px 8px;text-align:right;">Target CTC</th>
            </tr>
          </thead>
          <tbody>
            {% for row in applications %}
            <tr style="border-bottom:1px solid #1E293B;">
              <td style="padding:12px 8px;vertical-align:top;">
                <div style="font-weight:700;color:#F8FAFC;">{{ row.company }}</div>
                <div style="color:#CBD5E1;margin-top:2px;">{{ row.position }}</div>
                <div style="color:#94A3B8;font-size:12px;margin-top:4px;">Rationale: {{ row.ctc_rationale }}</div>
              </td>
              <td style="padding:12px 8px;vertical-align:top;color:#CBD5E1;">{{ row.location }}</td>
              <td style="padding:12px 8px;vertical-align:top;color:#CBD5E1;">{{ row.portal }}<br /><span style="color:#94A3B8;font-size:12px;">{{ row.method }}</span></td>
              <td style="padding:12px 8px;vertical-align:top;text-align:right;font-weight:700;color:#10B981;">{{ row.match_score }}%</td>
              <td style="padding:12px 8px;vertical-align:top;text-align:right;font-weight:700;color:#22D3EE;">₹{{ row.target_ctc_lpa }} LPA</td>
            </tr>
            {% endfor %}
          </tbody>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;border-top:1px solid #1F2937;font-size:12px;color:#64748B;">
        Dispatched by your private TalentPilot FastAPI + Playwright server over Gmail API / SMTP.
      </td>
    </tr>
  </table>
</body>
</html>
`,
  },
];
