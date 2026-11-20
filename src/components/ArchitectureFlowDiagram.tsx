import React, { useState } from "react";
import {
  Smartphone,
  Shield,
  Radio,
  Cpu,
  Database,
  Globe,
  Calculator,
  CheckCircle2,
  Mail,
  ArrowRight,
  ChevronRight,
} from "lucide-react";

interface FlowNode {
  id: string;
  step: string;
  lane: "voice" | "pipeline";
  title: string;
  subtitle: string;
  protocol: string;
  fileRef: string;
  explanation: string;
  ioContract: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FLOW_NODES: FlowNode[] = [
  // Flow 1: Mobile Voice & Tailscale Tunnel
  {
    id: "mobile-app",
    step: "01",
    lane: "voice",
    title: "iPhone & Android App",
    subtitle: "Expo Dev Client · NativeWind",
    protocol: "16kHz PCM Mic / 24kHz Speaker",
    fileRef: "mobile/app/(tabs)/voice.tsx",
    explanation:
      "Runs natively on your iPhone (Xcode/EAS) and Android (.apk) without App Store publishing. Captures duplex microphone audio, plays spoken responses via speaker/Bluetooth, displays the 1-Tap Approval Queue, and receives Expo Push Alerts.",
    ioContract: "Input: Voice / Tap → Output: Base64 PCM16 chunks + REST approvals",
    icon: Smartphone,
  },
  {
    id: "tailscale",
    step: "02",
    lane: "voice",
    title: "Tailscale Private Mesh",
    subtitle: "WireGuard 100.x.y.z Tunnel",
    protocol: "Encrypted P2P · Zero Open Ports",
    fileRef: "backend/config.yaml",
    explanation:
      "Creates an encrypted private LAN between your phone (on Wi-Fi or 5G) and your home PC / VPS. No public domain, no SSL renewal hassle, and no exposed firewall ports.",
    ioContract: "Routes ws://100.84.22.15:8000/ws/voice & /api/* securely",
    icon: Shield,
  },
  {
    id: "voice-bridge",
    step: "03",
    lane: "voice",
    title: "FastAPI Voice Bridge",
    subtitle: "Bidirectional WebSocket Hub",
    protocol: "Async WS ↔ Gemini Live v1beta",
    fileRef: "backend/voice_bridge.py",
    explanation:
      "Streams raw 16kHz PCM audio from your phone directly into Gemini 3.8 Live (`gemini-3.8-live`) over `v1beta` and forwards 24kHz voice responses back with instant barge-in interruption handling.",
    ioContract: "Bridges audio frames + intercepts tool calls (Apply / Skip / CTC)",
    icon: Radio,
  },
  {
    id: "langgraph",
    step: "04",
    lane: "voice",
    title: "LangGraph + SQLite",
    subtitle: "Stateful Agent Checkpointer",
    protocol: "Persistent Thread State",
    fileRef: "backend/data/talentpilot_checkpoints.sqlite",
    explanation:
      "Orchestrates multi-step job hunts, remembers every company already applied to, stores calculated CTC rationales, and pauses at human-in-the-loop approval interrupts until you say 'Apply' or tap Confirm.",
    ioContract: "Checkpoints every job state, CTC decision, form fill & email log",
    icon: Cpu,
  },

  // Flow 2: Portal Automation, CTC Engine & Reporting
  {
    id: "playwright-portals",
    step: "05",
    lane: "pipeline",
    title: "Playwright Connectors",
    subtitle: "Naukri · LinkedIn · Cutshort · Indeed",
    protocol: "launch_persistent_context + JSON",
    fileRef: "backend/connect_portals.py",
    explanation:
      "You log in once in a visible Chromium browser (completing 2FA/OTP manually). Playwright saves cookies in `*_auth.json`, crawls new roles headlessly, and runs a scheduled Naukri profile-refresh cron to boost recruiter visibility.",
    ioContract: "Outputs deduplicated JDs, salary bands, recruiter emails & deep links",
    icon: Globe,
  },
  {
    id: "chromadb",
    step: "06",
    lane: "pipeline",
    title: "ChromaDB Resume Match",
    subtitle: "Semantic Vector Fit (≥ 75%)",
    protocol: "Parsed resume.pdf Embeddings",
    fileRef: "backend/memory_store.py",
    explanation:
      "Embeds your `resume.pdf` and baseline rules locally in ChromaDB. Scores every scraped JD against your stack, seniority, and preferred cities — filtering out noisy listings below 75% semantic fit.",
    ioContract: "Input: Raw JD → Output: Vector Match % + matched skill overlap",
    icon: Database,
  },
  {
    id: "ctc-engine",
    step: "07",
    lane: "pipeline",
    title: "Dynamic CTC Engine",
    subtitle: "Guardrailed ₹ LPA Pricing",
    protocol: "Base × Tier × CoL × Seniority",
    fileRef: "backend/ctc_calculator.py",
    explanation:
      "Calculates an optimal Target CTC in ₹ LPA per company: scales your base CTC by company tier (FAANG 1.48x, Tier-1 VC 1.35x), Indian city CoL (Mumbai 1.10x, Bengaluru 1.08x), seniority, relocation buffer, and clamps to JD band & floor/ceiling.",
    ioContract: "Outputs Target CTC (₹ LPA), monthly gross & negotiation rationale",
    icon: Calculator,
  },
  {
    id: "approval-submit",
    step: "08",
    lane: "pipeline",
    title: "Approval & Submission",
    subtitle: "Playwright Form Fill / Email",
    protocol: "Voice Gate + LLM DOM Mapper",
    fileRef: "mobile/app/(tabs)/queue.tsx",
    explanation:
      "Pushes a notification to your phone. Once you approve by voice or 1-tap (or auto-apply is active), Playwright injects your Target CTC, notice period, and resume into the portal form—or dispatches a tailored recruiter email via Gmail API.",
    ioContract: "Executes form fill or Gmail outreach + logs status to SQLite",
    icon: CheckCircle2,
  },
  {
    id: "daily-report",
    step: "09",
    lane: "pipeline",
    title: "Daily HTML Digest",
    subtitle: "8:30 PM IST Email Summary",
    protocol: "Jinja2 HTML via Gmail / SMTP",
    fileRef: "backend/templates/daily_report.html",
    explanation:
      "Compiles every submitted role for the day into a clean HTML email showing Company, Position, Location, Portal/Method, Match Score, Target CTC Set, CTC Rationale, and direct links back to each portal listing.",
    ioContract: "Dispatches daily executive summary directly to your inbox",
    icon: Mail,
  },
];

interface ArchitectureFlowDiagramProps {
  onSelectBlueprintFile?: (filePath: string) => void;
}

export const ArchitectureFlowDiagram: React.FC<
  ArchitectureFlowDiagramProps
> = ({ onSelectBlueprintFile }) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>("voice-bridge");

  const voiceNodes = FLOW_NODES.filter((n) => n.lane === "voice");
  const pipelineNodes = FLOW_NODES.filter((n) => n.lane === "pipeline");
  const selectedNode =
    FLOW_NODES.find((n) => n.id === selectedNodeId) ?? FLOW_NODES[0];

  return (
    <section className="rounded-2xl bg-[#0F141D] border border-white/10 p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-100">
            End-to-End Architecture Flow Diagram
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Click any stage below to inspect its protocol, data contract, and
            source file in the monorepo
          </p>
        </div>
        <span className="text-xs font-mono text-cyan-300">
          9-Stage Private Pipeline
        </span>
      </div>

      {/* Lane 1: Real-Time Voice & Mobile Control Loop */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-cyan-300">
            Flow A · Mobile Voice &amp; Private Network Control Loop
          </span>
          <span className="font-mono text-slate-500">
            Phone ↔ Tailscale ↔ Server
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 relative">
          {voiceNodes.map((node, index) => {
            const Icon = node.icon;
            const active = selectedNode.id === node.id;
            return (
              <div key={node.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`flex-1 text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#152030] border-cyan-400/70"
                      : "bg-[#0B1018] border-white/8 hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-cyan-300">
                      {node.step}
                    </span>
                    <Icon
                      className={`w-4 h-4 ${
                        active ? "text-cyan-300" : "text-slate-400"
                      }`}
                    />
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-100">
                    {node.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {node.subtitle}
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-white/6 text-[10px] font-mono text-slate-500 truncate">
                    {node.protocol}
                  </div>
                </button>
                {index < voiceNodes.length - 1 && (
                  <div
                    className="hidden md:flex items-center text-cyan-400/60 shrink-0"
                    aria-hidden="true"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Visual Connector Between Lanes */}
      <div className="flex items-center justify-center gap-3 text-[11px] font-mono text-slate-500">
        <div className="h-px flex-1 bg-white/8" />
        <span>LangGraph dispatches Playwright &amp; Pricing Jobs ↓</span>
        <div className="h-px flex-1 bg-white/8" />
      </div>

      {/* Lane 2: Autonomous Job Search, Dynamic CTC & Reporting Pipeline */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-emerald-400">
            Flow B · Portal Crawling, Dynamic CTC Pricing &amp; Reporting Pipeline
          </span>
          <span className="font-mono text-slate-500">
            Scrape → Score → Price → Apply → Report
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {pipelineNodes.map((node, index) => {
            const Icon = node.icon;
            const active = selectedNode.id === node.id;
            return (
              <div key={node.id} className="flex items-stretch gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`flex-1 text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#122224] border-emerald-400/70"
                      : "bg-[#0B1018] border-white/8 hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-emerald-400">
                      {node.step}
                    </span>
                    <Icon
                      className={`w-4 h-4 ${
                        active ? "text-emerald-400" : "text-slate-400"
                      }`}
                    />
                  </div>
                  <div className="mt-2 text-xs font-semibold text-slate-100">
                    {node.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                    {node.subtitle}
                  </div>
                </button>
                {index < pipelineNodes.length - 1 && (
                  <div
                    className="hidden md:flex items-center text-emerald-400/60 shrink-0"
                    aria-hidden="true"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Node Inspector Panel */}
      <div className="rounded-xl bg-[#0B1018] border border-white/10 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-mono text-xs font-semibold text-cyan-300">
              Stage {selectedNode.step}
            </span>
            <span className="text-sm font-bold text-slate-100">
              {selectedNode.title}
            </span>
            <span className="text-xs text-slate-400">
              · {selectedNode.protocol}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
            {selectedNode.explanation}
          </p>
          <p className="text-xs font-mono text-emerald-400">
            {selectedNode.ioContract}
          </p>
        </div>

        {onSelectBlueprintFile && (
          <button
            type="button"
            onClick={() => onSelectBlueprintFile(selectedNode.fileRef)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-mono text-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-center"
          >
            Inspect {selectedNode.fileRef}
          </button>
        )}
      </div>
    </section>
  );
};
