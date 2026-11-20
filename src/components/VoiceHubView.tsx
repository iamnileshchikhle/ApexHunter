import React, { useState } from "react";
import {
  Mic,
  MicOff,
  Square,
  ShieldCheck,
  Bot,
  SlidersHorizontal,
  X,
  Paperclip,
  Clock,
  Send,
  Compass,
  ListChecks,
  Mail,
  RefreshCw,
  ExternalLink,
  FileText,
  Link2,
  Copy,
  Check,
  Loader2,
  Globe,
} from "lucide-react";
import type {
  CtcConfig,
  JobRole,
  PortalSession,
  TranscriptEntry,
} from "../types";
import type { LiveConnectionState } from "../hooks/useGeminiLive";
import { calculateDynamicCtc } from "../utils/ctcEngine";

interface VoiceHubViewProps {
  mode: "voice_approval" | "auto_apply";
  onModeChange: (mode: "voice_approval" | "auto_apply") => void;
  liveStatus: LiveConnectionState;
  liveError: string | null;
  isMuted: boolean;
  onToggleMute: () => void;
  audioLevels: number[];
  onStartVoice: () => void;
  onStopVoice: () => void;
  transcript: TranscriptEntry[];
  activeRole: JobRole | null;
  queuedCount: number;
  ctcConfig: CtcConfig;
  portals: PortalSession[];
  isSendingCommand: boolean;
  isHunting: boolean;
  isImportingUrl: boolean;
  huntError: string | null;
  onSendTextCommand: (text: string) => void;
  onTriggerHunt: (city: string, roleQuery: string) => Promise<void>;
  onImportJobUrl: (url: string) => Promise<void>;
  onApproveRole: (roleId: string, sendEmail?: boolean) => void;
  onSkipRole: (roleId: string) => void;
  onOpenCtcAdjust: (role: JobRole) => void;
  onOpenEmailDraft: (role: JobRole) => void;
  onOpenJobDetail: (role: JobRole) => void;
  onOpenPortalsTab: () => void;
}

const SUGGESTED_PROMPTS = [
  { label: "Trigger hunt in Bengaluru", icon: Compass },
  { label: "Read top 3 jobs in my queue", icon: ListChecks },
  { label: "Adjust CTC to 20 LPA", icon: SlidersHorizontal },
  { label: "Check portal sessions", icon: RefreshCw },
];

export const VoiceHubView: React.FC<VoiceHubViewProps> = ({
  mode,
  onModeChange,
  liveStatus,
  liveError,
  isMuted,
  onToggleMute,
  audioLevels,
  onStartVoice,
  onStopVoice,
  transcript,
  activeRole,
  queuedCount,
  ctcConfig,
  portals,
  isSendingCommand,
  isHunting,
  isImportingUrl,
  huntError,
  onSendTextCommand,
  onTriggerHunt,
  onImportJobUrl,
  onApproveRole,
  onSkipRole,
  onOpenCtcAdjust,
  onOpenEmailDraft,
  onOpenJobDetail,
  onOpenPortalsTab,
}) => {
  const [commandInput, setCommandInput] = useState("");
  const [pasteUrl, setPasteUrl] = useState("");
  const [copiedUrl, setCopiedUrl] = useState(false);

  const isLive =
    liveStatus === "listening" ||
    liveStatus === "speaking" ||
    liveStatus === "connecting";

  const activeCtc = activeRole
    ? calculateDynamicCtc(activeRole, ctcConfig)
    : null;

  const handleSubmitCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = commandInput.trim();
    if (!cleaned || isSendingCommand) return;
    onSendTextCommand(cleaned);
    setCommandInput("");
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteUrl.trim() || isImportingUrl) return;
    await onImportJobUrl(pasteUrl.trim());
    setPasteUrl("");
  };

  const statusText =
    liveStatus === "listening"
      ? "Listening duplex · 16kHz PCM"
      : liveStatus === "speaking"
      ? "ApexHunter speaking · 24kHz PCM"
      : liveStatus === "connecting"
      ? "Connecting Gemini Live..."
      : liveStatus === "error"
      ? "Connection interrupted"
      : "Ready for voice or text command";

  return (
    <div className="space-y-6">
      {/* Top Mode Selector & Connection Summary Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            ApexHunter Voice Hub
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span
                className={`w-2 h-2 rounded-full ${
                  liveStatus === "listening" || liveStatus === "speaking"
                    ? "bg-emerald-400"
                    : liveStatus === "connecting"
                    ? "bg-amber-400"
                    : liveStatus === "error"
                    ? "bg-rose-400"
                    : "bg-slate-600"
                }`}
              />
              {statusText}
            </span>
            <span aria-hidden="true">·</span>
            <span>Live Google Search grounded roles</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {queuedCount} verified in queue
            </span>
          </div>
        </div>

        {/* Segmented Control */}
        <div
          className="inline-flex items-center p-1 rounded-xl bg-[#0F141D] border border-white/8 self-start md:self-auto"
          role="tablist"
          aria-label="Execution mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "voice_approval"}
            onClick={() => onModeChange("voice_approval")}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === "voice_approval"
                ? "bg-[#1A2434] text-cyan-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Voice Approval
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "auto_apply"}
            onClick={() => onModeChange("auto_apply")}
            className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === "auto_apply"
                ? "bg-[#1A2434] text-cyan-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Bot className="w-4 h-4" />
            Full Auto-Apply
          </button>
        </div>
      </div>

      {/* Main 2-Column Desktop Workspace / Stacked Mobile View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Duplex Voice Stage + Live Transcript + Suggested Prompts */}
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-2xl bg-[#0F141D] border border-white/8 p-6">
            <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
              <span className="font-mono text-cyan-300">
                {isLive ? "Duplex Audio Active" : "Tap Microphone to Connect"}
              </span>
              <span>Say &ldquo;Approve&rdquo;, &ldquo;Skip&rdquo;, or &ldquo;Hunt in Mumbai&rdquo;</span>
            </div>

            <div className="mt-6 flex flex-col items-center">
              <div className="flex items-center justify-center gap-4">
                {isLive && (
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
                    className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                      isMuted
                        ? "bg-amber-500/15 border-amber-400/40 text-amber-300"
                        : "bg-[#161E2B] border-white/10 text-slate-300 hover:text-slate-100"
                    }`}
                  >
                    {isMuted ? (
                      <MicOff className="w-5 h-5" />
                    ) : (
                      <Mic className="w-5 h-5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={isLive ? onStopVoice : onStartVoice}
                  aria-label={
                    isLive ? "Stop live voice session" : "Start live voice session"
                  }
                  className={`relative h-22 w-22 rounded-2xl flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                    isLive
                      ? "bg-cyan-400 text-slate-950 shadow-[0_0_40px_rgba(6,229,255,0.32)]"
                      : "bg-cyan-400/15 text-cyan-300 border border-cyan-400/40 hover:bg-cyan-400/25"
                  }`}
                >
                  <Mic className="w-8 h-8" />
                </button>

                {isLive && (
                  <button
                    type="button"
                    onClick={onStopVoice}
                    aria-label="Disconnect session"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#161E2B] border border-white/10 text-slate-300 hover:text-rose-300 hover:border-rose-400/30 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                )}
              </div>

              <div
                className="mt-6 h-12 flex items-center justify-center gap-1.5"
                aria-hidden="true"
              >
                {audioLevels.map((lvl, idx) => {
                  const heightPx = Math.max(6, Math.round(lvl * 44));
                  const isCenter = idx >= 6 && idx <= 13;
                  return (
                    <div
                      key={idx}
                      style={{ height: `${heightPx}px` }}
                      className={`w-1.5 rounded-full transition-[height] duration-100 ${
                        isLive
                          ? isCenter
                            ? "bg-cyan-300"
                            : "bg-cyan-500/60"
                          : "bg-slate-700/80"
                      }`}
                    />
                  );
                })}
              </div>

              {liveError && (
                <p className="mt-4 text-xs text-rose-300 text-center max-w-md">
                  {liveError}
                </p>
              )}
            </div>

            <form
              onSubmit={handleSubmitCommand}
              className="mt-6 pt-4 border-t border-white/8 flex items-center gap-2"
            >
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder='Ask ApexHunter (e.g. "Trigger hunt in Pune" or "Read top 3 jobs")'
                className="flex-1 h-11 rounded-xl bg-[#151C28] border border-white/10 px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={isSendingCommand || !commandInput.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-cyan-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-cyan-300 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                {isSendingCommand ? "Running" : "Send"}
              </button>
            </form>
          </section>

          {/* Live Transcript Thread */}
          <section className="rounded-2xl bg-[#0F141D] border border-white/8 p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-medium text-slate-200">
                Conversation Feed
              </span>
              <span className="font-mono tabular-nums">
                {transcript.length} turns
              </span>
            </div>

            {transcript.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 leading-relaxed">
                Start the live microphone or tap a prompt below. ApexHunter only
                reads and acts on verified live job listings in your queue.
              </p>
            ) : (
              <div className="space-y-4 max-h-[320px] overflow-y-auto pr-1">
                {transcript.map((item) => {
                  if (item.speaker === "candidate") {
                    return (
                      <div key={item.id} className="flex flex-col items-end">
                        <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-[#1A2231] border border-white/8 px-4 py-3 text-sm text-slate-100">
                          {item.text}
                        </div>
                        <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
                          Candidate · {item.timestamp}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={item.id} className="flex flex-col items-start">
                      <div className="w-full rounded-2xl rounded-bl-sm bg-[#121925] border border-white/8 p-4">
                        <div className="flex items-center justify-between text-xs text-cyan-300 font-medium">
                          <span>ApexHunter Agent</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {item.timestamp}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-200 leading-relaxed">
                          {item.text}
                        </p>
                        {item.confidence && (
                          <div className="mt-3 pt-2.5 border-t border-white/6 text-[11px] font-mono text-slate-400">
                            {item.confidence}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Suggested Prompts */}
          <section>
            <div className="flex items-center justify-between mb-2.5 text-xs text-slate-400">
              <span className="font-medium text-slate-300">
                Quick Voice &amp; Command Prompts
              </span>
              <span>Tap to run</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    disabled={isSendingCommand}
                    onClick={() => onSendTextCommand(item.label)}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#0F141D] border border-white/10 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Icon className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    &ldquo;{item.label}&rdquo;
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Active Real Job Spotlight + Import URL + Portal Strip */}
        <div className="lg:col-span-6 space-y-6">
          {isHunting && !activeRole ? (
            <section className="rounded-2xl bg-[#0F141D] border border-white/10 p-8 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-cyan-300" />
              <h2 className="text-base font-semibold text-slate-100">
                Searching Live Web Job Boards...
              </h2>
              <p className="text-xs text-slate-400 max-w-md leading-relaxed">
                ApexHunter is querying Google Search Grounding for real active
                engineering openings with verified direct URLs. No placeholder
                data is shown.
              </p>
            </section>
          ) : activeRole && activeCtc ? (
            <section className="rounded-2xl bg-[#0F141D] border border-white/10 p-6">
              {/* Role Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[#1A2434] border border-white/10 flex items-center justify-center font-display font-bold text-base text-slate-100 shrink-0">
                    {activeRole.companyInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h2 className="text-lg font-bold text-slate-100">
                        {activeRole.company}
                      </h2>
                      <span className="text-xs font-mono text-cyan-300">
                        · {activeRole.portal}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-200 mt-0.5">
                      {activeRole.title}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {activeRole.location} · {activeRole.workModeDetail} ·{" "}
                      <span className="text-emerald-400">
                        {activeRole.groundedVia}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-400">
                    {activeRole.matchScore}%
                  </div>
                  <div className="text-[11px] text-slate-400">Skill Match</div>
                </div>
              </div>

              {/* Target CTC Recommendation */}
              <div className="mt-5 pt-5 border-t border-white/8">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    Calculated Target CTC
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold font-mono tabular-nums text-cyan-300">
                      ₹{activeCtc.targetCtcLpa.toFixed(1)} LPA
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      (₹{activeCtc.monthlyGrossLakhs.toFixed(2)}L/mo)
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-xs font-mono text-emerald-400">
                  {activeCtc.formulaSummary}
                </p>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  {activeRole.customRationale || activeCtc.rationale}
                </p>
              </div>

              {/* Full Grounded Job Description & Verified URL */}
              <div className="mt-4 pt-4 border-t border-white/8 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Extracted Job Description
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenJobDetail(activeRole)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Expand Modal
                  </button>
                </div>

                <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  {activeRole.description}
                </p>

                {activeRole.highlights && activeRole.highlights.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {activeRole.highlights.map((bullet, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 leading-relaxed"
                      >
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Verified Source Link Bar */}
                <div className="rounded-xl bg-[#0B1018] border border-white/8 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <a
                      href={activeRole.portalJobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-cyan-300 hover:text-cyan-200 truncate underline-offset-2 hover:underline"
                      title={activeRole.portalJobUrl}
                    >
                      {activeRole.sourceTitle || activeRole.portalJobUrl}
                    </a>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(
                          activeRole.portalJobUrl
                        );
                        setCopiedUrl(true);
                        setTimeout(() => setCopiedUrl(false), 1800);
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#151C28] hover:bg-[#1E293B] border border-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy URL
                        </>
                      )}
                    </button>
                    <a
                      href={activeRole.portalJobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/35 text-[11px] font-semibold text-cyan-300 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Verify Live Job
                    </a>
                  </div>
                </div>
              </div>

              <div className="mt-3 text-xs text-slate-400">
                <span className="text-slate-500">Matched stack: </span>
                <span className="text-slate-300">
                  {activeRole.skillsMatched.join(" · ")}
                </span>
              </div>

              {/* Action Controls */}
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={() => onApproveRole(activeRole.id, false)}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-sm flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Check className="w-4 h-4" />
                    Approve &amp; Queue for Submit
                  </span>
                  <span className="text-xs font-mono font-semibold text-slate-900">
                    ₹{activeCtc.targetCtcLpa.toFixed(1)} LPA
                  </span>
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenCtcAdjust(activeRole)}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#161E2B] hover:bg-[#1D2738] border border-white/10 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
                    Adjust CTC
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenEmailDraft(activeRole)}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#161E2B] hover:bg-[#1D2738] border border-white/10 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5 text-emerald-400" />
                    Draft Email
                  </button>

                  <button
                    type="button"
                    onClick={() => onSkipRole(activeRole.id)}
                    className="col-span-2 sm:col-span-1 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#161E2B] hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/30 text-xs font-semibold text-slate-300 hover:text-rose-200 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5 text-rose-400" />
                    Skip Role
                  </button>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  {ctcConfig.resumeFileName}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  Notice: {ctcConfig.noticePeriodDays} days
                </span>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl bg-[#0F141D] border border-white/10 p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Fetch Real Live Job Postings
                </h2>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                  ApexHunter never displays fake sample jobs. Run a live Google
                  Search grounded hunt or paste any real LinkedIn, Naukri,
                  Cutshort, Indeed, or careers page URL below.
                </p>
              </div>

              {huntError && (
                <p className="text-xs text-rose-300 leading-relaxed">
                  {huntError}
                </p>
              )}

              <button
                type="button"
                disabled={isHunting}
                onClick={() =>
                  onTriggerHunt("Bengaluru", "Senior Full-Stack Engineer")
                }
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                Search Real Live Jobs in Bengaluru
              </button>
            </section>
          )}

          {/* Paste Real Job URL Importer */}
          <form
            onSubmit={handleImportSubmit}
            className="rounded-2xl bg-[#0F141D] border border-white/8 p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                Import Any Real Job URL
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                Gemini URL Context
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={pasteUrl}
                onChange={(e) => setPasteUrl(e.target.value)}
                placeholder="Paste real Naukri, LinkedIn, Cutshort, Greenhouse, or Lever URL..."
                className="flex-1 h-11 rounded-xl bg-[#151C28] border border-white/10 px-3.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={isImportingUrl || !pasteUrl.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-cyan-400/40 text-xs font-semibold text-cyan-300 inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isImportingUrl ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Reading JD...
                  </>
                ) : (
                  "Extract & Price"
                )}
              </button>
            </div>
          </form>

          {/* Local Playwright Portals Summary */}
          <section className="rounded-2xl bg-[#0F141D] border border-white/8 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Self-Hosted Playwright Portals
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Run <code className="font-mono text-cyan-300">connect_portals.py</code>{" "}
                  on your PC/VPS for logged-in auto-fill
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPortalsTab}
                className="text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Configure
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {portals.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={onOpenPortalsTab}
                  className="text-left p-3 rounded-xl bg-[#141B27] hover:bg-[#192232] border border-white/8 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        p.status === "active" || p.status === "crawling"
                          ? "bg-emerald-400"
                          : p.status === "expiring"
                          ? "bg-amber-400"
                          : "bg-slate-500"
                      }`}
                    />
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {p.portal}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 truncate">
                    {p.statusDetail}
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
