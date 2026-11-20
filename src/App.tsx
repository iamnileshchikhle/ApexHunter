import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import {
  Mic,
  ClipboardCheck,
  FileSpreadsheet,
  Shield,
  Code2,
  Download,
} from "lucide-react";
import type {
  ActiveTab,
  CompanyTier,
  CtcConfig,
  JobRole,
  PortalName,
  PortalSession,
  SeniorityLevel,
  TranscriptEntry,
  WorkMode,
} from "./types";
import {
  DEFAULT_CTC_CONFIG,
  INITIAL_PORTALS,
  INITIAL_ROLES,
  INITIAL_TRANSCRIPT,
} from "./data/initialData";
import { BLUEPRINT_FILES } from "./data/monorepoFiles";
import { calculateDynamicCtc } from "./utils/ctcEngine";
import { buildPortalAppliedHistoryUrl } from "./utils/portalUrls";
import { useGeminiLive, type LiveToolAction } from "./hooks/useGeminiLive";
import { VoiceHubView } from "./components/VoiceHubView";
import { QueueView } from "./components/QueueView";
import { ReportsView } from "./components/ReportsView";
import { PortalsView } from "./components/PortalsView";
import { BlueprintView } from "./components/BlueprintView";
import { CtcAdjustModal } from "./components/CtcAdjustModal";
import { EmailDraftModal } from "./components/EmailDraftModal";
import { JobDetailModal } from "./components/JobDetailModal";
import { ApexHunterLogo } from "./components/ApexHunterBrand";

function nowClock(): string {
  return new Date().toLocaleTimeString("en-IN", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function initialsFromCompany(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function normalizeRoleFromServer(
  item: Record<string, unknown>,
  homeCity: string,
  fallbackCity: string,
  fallbackTitle: string,
  idx: number
): JobRole | null {
  const portalJobUrl = String(item.portalJobUrl || "").trim();
  if (!portalJobUrl.startsWith("http")) return null;

  const validPortals: PortalName[] = [
    "Cutshort",
    "LinkedIn",
    "Naukri",
    "Indeed",
    "Company Careers",
  ];
  const validTiers: CompanyTier[] = [
    "faang_global",
    "tier1_vc_startup",
    "enterprise_mnc",
    "mid_size_product",
    "early_seed",
  ];
  const validModes: WorkMode[] = ["Hybrid", "On-site", "Remote"];
  const validSeniority: SeniorityLevel[] = [
    "Mid-Level (SDE-2)",
    "Senior (SDE-3)",
    "Staff / Lead",
    "Principal",
  ];

  const company = String(item.company || "Hiring Company").trim();
  const title = String(item.title || fallbackTitle).trim();
  const portalRaw = String(item.portal || "Company Careers") as PortalName;
  const portal = validPortals.includes(portalRaw)
    ? portalRaw
    : "Company Careers";
  const tierRaw = String(
    item.companyTier || "mid_size_product"
  ) as CompanyTier;
  const companyTier = validTiers.includes(tierRaw)
    ? tierRaw
    : "mid_size_product";
  const modeRaw = String(item.workMode || "Hybrid") as WorkMode;
  const workMode = validModes.includes(modeRaw) ? modeRaw : "Hybrid";
  const senRaw = String(item.seniority || "Senior (SDE-3)") as SeniorityLevel;
  const seniority = validSeniority.includes(senRaw) ? senRaw : "Senior (SDE-3)";
  const loc = String(item.location || fallbackCity).trim();

  const jdMin =
    typeof item.jdMinLpa === "number" && item.jdMinLpa > 0
      ? item.jdMinLpa
      : undefined;
  const jdMax =
    typeof item.jdMaxLpa === "number" && item.jdMaxLpa > 0
      ? item.jdMaxLpa
      : undefined;

  return {
    id: `live-role-${Date.now()}-${idx}`,
    company,
    companyInitials: initialsFromCompany(company),
    title,
    portal,
    location: loc,
    workMode,
    workModeDetail: String(item.workModeDetail || workMode),
    matchScore: Math.max(70, Math.min(97, Number(item.matchScore || 84))),
    companyTier,
    seniority,
    jdMinLpa: jdMin,
    jdMaxLpa: jdMax,
    requiresRelocation:
      !loc.toLowerCase().includes(homeCity.toLowerCase()) &&
      workMode !== "Remote",
    recruiterEmail: item.recruiterEmail
      ? String(item.recruiterEmail)
      : undefined,
    recruiterName: item.recruiterName ? String(item.recruiterName) : undefined,
    method: item.recruiterEmail
      ? "Direct Recruiter Email"
      : "Direct Portal Apply",
    portalJobUrl,
    portalAppliedHistoryUrl: buildPortalAppliedHistoryUrl(portal, portalJobUrl),
    sourceTitle: item.sourceTitle ? String(item.sourceTitle) : undefined,
    groundedVia:
      item.groundedVia === "Direct URL Import"
        ? "Direct URL Import"
        : "Google Search Live",
    description: String(
      item.description ||
        "Open the verified live job link to view full details on the employer's portal."
    ),
    highlights: Array.isArray(item.highlights)
      ? item.highlights.map(String)
      : [],
    skillsMatched: Array.isArray(item.skillsMatched)
      ? item.skillsMatched.map(String)
      : [],
    postedAgo: "Verified live",
    status: "queued",
  };
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("voice");
  const [mode, setMode] = useState<"voice_approval" | "auto_apply">(
    "voice_approval"
  );
  const [roles, setRoles] = useState<JobRole[]>(INITIAL_ROLES);
  const [ctcConfig, setCtcConfig] = useState<CtcConfig>(DEFAULT_CTC_CONFIG);
  const [portals, setPortals] = useState<PortalSession[]>(INITIAL_PORTALS);
  const [transcript, setTranscript] =
    useState<TranscriptEntry[]>(INITIAL_TRANSCRIPT);

  const [adjustingRole, setAdjustingRole] = useState<JobRole | null>(null);
  const [draftingRole, setDraftingRole] = useState<JobRole | null>(null);
  const [detailRole, setDetailRole] = useState<JobRole | null>(null);
  const [isSendingCommand, setIsSendingCommand] = useState(false);
  const [isHunting, setIsHunting] = useState(false);
  const [isImportingUrl, setIsImportingUrl] = useState(false);
  const [huntError, setHuntError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const initialHuntRanRef = useRef(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3400);
  }, []);

  const queuedRoles = useMemo(
    () => roles.filter((r) => r.status === "queued"),
    [roles]
  );
  const appliedRoles = useMemo(
    () => roles.filter((r) => r.status === "applied"),
    [roles]
  );
  const activeRole = queuedRoles[0] ?? null;

  const appendTranscript = useCallback(
    (speaker: "candidate" | "agent", text: string, confidence?: string) => {
      setTranscript((prev) => [
        ...prev,
        {
          id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          speaker,
          text,
          timestamp: nowClock(),
          confidence,
        },
      ]);
    },
    []
  );

  const handleApproveRole = useCallback(
    (roleId: string, sendEmail = false) => {
      setRoles((prev) => {
        const found = prev.find((r) => r.id === roleId);
        if (!found) return prev;
        const ctc = calculateDynamicCtc(found, ctcConfig);
        showToast(
          `Approved ${found.company} at ₹${ctc.targetCtcLpa.toFixed(1)} LPA · Open live link in Applied tab to submit`
        );
        return prev.map((r) =>
          r.id === roleId
            ? {
                ...r,
                status: "applied",
                submissionState: "approved_open_portal",
                appliedAt: `Approved ${new Date().toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`,
                emailSent: sendEmail,
              }
            : r
        );
      });
    },
    [ctcConfig, showToast]
  );

  const handleConfirmSubmitted = useCallback(
    (roleId: string, note: string) => {
      setRoles((prev) =>
        prev.map((r) =>
          r.id === roleId
            ? {
                ...r,
                submissionState: "user_confirmed_submitted",
                verificationNote: note,
                appliedAt: `Submitted ${new Date().toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`,
              }
            : r
        )
      );
      showToast("Marked application as confirmed submitted");
    },
    [showToast]
  );

  const handleSkipRole = useCallback(
    (roleId: string) => {
      setRoles((prev) => {
        const found = prev.find((r) => r.id === roleId);
        if (found) showToast(`Skipped ${found.company} · ${found.title}`);
        return prev.map((r) =>
          r.id === roleId ? { ...r, status: "skipped" } : r
        );
      });
    },
    [showToast]
  );

  const handleApproveAllHighMatch = useCallback(() => {
    let count = 0;
    const stamp = `Approved ${new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
    setRoles((prev) =>
      prev.map((r) => {
        if (r.status === "queued" && r.matchScore >= 88) {
          count += 1;
          return {
            ...r,
            status: "applied",
            submissionState: "approved_open_portal",
            appliedAt: stamp,
          };
        }
        return r;
      })
    );
    showToast(
      count > 0
        ? `Moved ${count} high-match roles to Submission Tracker`
        : "No queued roles scored ≥ 88% match"
    );
  }, [showToast]);

  const handleTriggerHunt = useCallback(
    async (city: string, roleQuery: string) => {
      setIsHunting(true);
      setHuntError(null);
      try {
        const res = await fetch("/api/agent/hunt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ city, roleQuery }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Live job search failed");
        }

        const incoming: JobRole[] = (data.roles ?? [])
          .map((item: Record<string, unknown>, idx: number) =>
            normalizeRoleFromServer(
              item,
              ctcConfig.homeCity,
              city,
              roleQuery,
              idx
            )
          )
          .filter((r: JobRole | null): r is JobRole => Boolean(r));

        if (incoming.length === 0) {
          setHuntError(
            "No verified live job URLs were returned for this query. Try another city/role or paste a direct job URL."
          );
          return;
        }

        setRoles((prev) => {
          const existingUrls = new Set(prev.map((p) => p.portalJobUrl));
          const deduped = incoming.filter(
            (r: JobRole) => !existingUrls.has(r.portalJobUrl)
          );
          return [...deduped, ...prev];
        });
        showToast(
          `Found ${incoming.length} live Google-grounded jobs in ${city}`
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Could not run live job search";
        setHuntError(msg);
        showToast(msg);
      } finally {
        setIsHunting(false);
      }
    },
    [ctcConfig.homeCity, showToast]
  );

  const handleImportJobUrl = useCallback(
    async (url: string) => {
      setIsImportingUrl(true);
      setHuntError(null);
      try {
        const res = await fetch("/api/agent/import-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not extract job URL");
        }

        const normalized = normalizeRoleFromServer(
          data.role ?? {},
          ctcConfig.homeCity,
          "India",
          "Imported Role",
          0
        );
        if (!normalized) {
          throw new Error("Could not parse job details from that URL.");
        }

        setRoles((prev) => [normalized, ...prev]);
        showToast(`Imported real job: ${normalized.company} · ${normalized.title}`);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to import job URL";
        setHuntError(msg);
        showToast(msg);
      } finally {
        setIsImportingUrl(false);
      }
    },
    [ctcConfig.homeCity, showToast]
  );

  // Automatically fetch real live Google-grounded listings on first mount
  useEffect(() => {
    if (initialHuntRanRef.current) return;
    initialHuntRanRef.current = true;
    handleTriggerHunt("Bengaluru", "Senior Full-Stack Engineer");
  }, [handleTriggerHunt]);

  const handleSaveCtcAdjustment = useCallback(
    (
      roleId: string,
      updates: Partial<JobRole>,
      updatedConfig?: Partial<CtcConfig>
    ) => {
      if (updatedConfig) {
        setCtcConfig((prev) => ({ ...prev, ...updatedConfig }));
      }
      setRoles((prev) =>
        prev.map((r) => (r.id === roleId ? { ...r, ...updates } : r))
      );
      showToast("Updated Target CTC & rationale");
    },
    [showToast]
  );

  const executeAgentAction = useCallback(
    (action: LiveToolAction) => {
      const { name, args } = action;
      const findTarget = () => {
        if (args.company) {
          const match = queuedRoles.find((r) =>
            r.company
              .toLowerCase()
              .includes(String(args.company).toLowerCase())
          );
          if (match) return match;
        }
        return activeRole;
      };

      if (name === "approve_current_role") {
        const target = findTarget();
        if (target) {
          handleApproveRole(target.id, Boolean(args.sendRecruiterEmail));
        }
      } else if (name === "skip_current_role") {
        const target = findTarget();
        if (target) handleSkipRole(target.id);
      } else if (name === "adjust_target_ctc") {
        const target = findTarget();
        const newLpa = Number(args.targetCtcLpa);
        if (target && !Number.isNaN(newLpa) && newLpa > 0) {
          handleSaveCtcAdjustment(target.id, {
            overrideCtcLpa: newLpa,
            customRationale: `Voice command updated Target CTC to ₹${newLpa.toFixed(1)} LPA.`,
          });
        }
      } else if (name === "trigger_job_hunt") {
        const city = String(args.city || "Bengaluru");
        const roleQuery = String(
          args.roleQuery || "Senior Full-Stack Engineer"
        );
        handleTriggerHunt(city, roleQuery);
      } else if (name === "check_portal_sessions") {
        setActiveTab("portals");
      }
    },
    [
      activeRole,
      queuedRoles,
      handleApproveRole,
      handleSkipRole,
      handleSaveCtcAdjustment,
      handleTriggerHunt,
    ]
  );

  const liveContextPayload = useMemo(() => {
    return {
      mode,
      appliedCount: appliedRoles.length,
      activeRole: activeRole
        ? {
            id: activeRole.id,
            company: activeRole.company,
            title: activeRole.title,
            portal: activeRole.portal,
            location: activeRole.location,
            workMode: activeRole.workMode,
            matchScore: activeRole.matchScore,
            targetCtcLpa: calculateDynamicCtc(activeRole, ctcConfig)
              .targetCtcLpa,
            portalJobUrl: activeRole.portalJobUrl,
            status: activeRole.status,
          }
        : null,
      queuedRoles: queuedRoles.slice(0, 6).map((r) => ({
        id: r.id,
        company: r.company,
        title: r.title,
        portal: r.portal,
        location: r.location,
        workMode: r.workMode,
        matchScore: r.matchScore,
        targetCtcLpa: calculateDynamicCtc(r, ctcConfig).targetCtcLpa,
        portalJobUrl: r.portalJobUrl,
        status: r.status,
      })),
      portals: portals.map((p) => ({
        portal: p.portal,
        status: p.status,
        statusDetail: p.statusDetail,
        lastSynced: p.lastSynced,
      })),
    };
  }, [mode, appliedRoles.length, activeRole, queuedRoles, portals, ctcConfig]);

  const {
    status: liveStatus,
    errorMessage: liveError,
    isMuted,
    setIsMuted,
    levels: audioLevels,
    startSession,
    stopSession,
    sendLiveTextPrompt,
  } = useGeminiLive({
    contextPayload: liveContextPayload,
    onUserTranscript: (text) => appendTranscript("candidate", text),
    onAgentTranscript: (text) =>
      appendTranscript("agent", text, "Gemini Live · 24kHz PCM duplex"),
    onToolAction: executeAgentAction,
  });

  const handleSendTextCommand = useCallback(
    async (text: string) => {
      appendTranscript("candidate", text);

      if (
        (liveStatus === "listening" || liveStatus === "speaking") &&
        sendLiveTextPrompt(text)
      ) {
        return;
      }

      setIsSendingCommand(true);
      try {
        const res = await fetch("/api/agent/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: text,
            context: liveContextPayload,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Command request failed");
        }

        appendTranscript(
          "agent",
          data.reply || "Command executed.",
          "Gemini 4 Hydrogen · Tool intent resolved"
        );

        if (data.action && data.action !== "none") {
          executeAgentAction({
            name: data.action,
            args: {
              company: data.company,
              targetCtcLpa: data.targetCtcLpa,
              city: data.city,
              roleQuery: data.roleQuery,
            },
          });
        }
      } catch (err) {
        appendTranscript(
          "agent",
          err instanceof Error
            ? `Unable to reach Gemini backend: ${err.message}`
            : "Unable to process command right now."
        );
      } finally {
        setIsSendingCommand(false);
      }
    },
    [
      appendTranscript,
      liveStatus,
      sendLiveTextPrompt,
      liveContextPayload,
      executeAgentAction,
    ]
  );

  const handleExportMonorepo = async () => {
    const zip = new JSZip();
    for (const file of BLUEPRINT_FILES) {
      zip.file(file.path, file.content.replace(/TalentPilot/g, "ApexHunter").replace(/talentpilot/g, "apexhunter"));
    }
    try {
      const iconRes = await fetch("/favicon.svg");
      if (iconRes.ok) {
        const svgText = await iconRes.text();
        zip.file("mobile/assets/icon.svg", svgText);
      }
    } catch {
      // Optional asset bundling fallback
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "apexhunter-expo-backend-monorepo.zip";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded ApexHunter Expo + Python monorepo ZIP");
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "voice", label: "Voice Hub", mobileLabel: "Voice", icon: Mic },
    {
      id: "queue",
      label: "Queue",
      mobileLabel: "Queue",
      icon: ClipboardCheck,
      badge: queuedRoles.length,
    },
    {
      id: "applied",
      label: "Applied",
      mobileLabel: "Applied",
      icon: FileSpreadsheet,
    },
    { id: "portals", label: "Portals", mobileLabel: "Portals", icon: Shield },
    {
      id: "blueprint",
      label: "Blueprint",
      mobileLabel: "Code",
      icon: Code2,
    },
  ];

  return (
    <div className="min-h-screen bg-[#080B10] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#080B10]/92 backdrop-blur-md border-b border-white/8">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab("voice")}
            className="whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F068]/60 rounded-lg"
            aria-label="ApexHunter Home"
          >
            <ApexHunterLogo showTagline />
          </button>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? "text-cyan-300 border-cyan-400"
                      : "text-slate-400 border-transparent hover:text-slate-100"
                  }`}
                >
                  {item.label}
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="ml-1.5 font-mono text-xs text-cyan-300 tabular-nums">
                      ({item.badge})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleExportMonorepo}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Monorepo
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-10">
        {activeTab === "voice" && (
          <VoiceHubView
            mode={mode}
            onModeChange={(nextMode) => {
              setMode(nextMode);
              showToast(
                nextMode === "auto_apply"
                  ? "Auto-Apply flag set (requires local Playwright backend)"
                  : "Voice Approval gate enabled"
              );
            }}
            liveStatus={liveStatus}
            liveError={liveError}
            isMuted={isMuted}
            onToggleMute={() => setIsMuted((m) => !m)}
            audioLevels={audioLevels}
            onStartVoice={startSession}
            onStopVoice={stopSession}
            transcript={transcript}
            activeRole={activeRole}
            queuedCount={queuedRoles.length}
            ctcConfig={ctcConfig}
            portals={portals}
            isSendingCommand={isSendingCommand || isHunting}
            isHunting={isHunting}
            isImportingUrl={isImportingUrl}
            huntError={huntError}
            onSendTextCommand={handleSendTextCommand}
            onTriggerHunt={handleTriggerHunt}
            onImportJobUrl={handleImportJobUrl}
            onApproveRole={handleApproveRole}
            onSkipRole={handleSkipRole}
            onOpenCtcAdjust={(role) => setAdjustingRole(role)}
            onOpenEmailDraft={(role) => setDraftingRole(role)}
            onOpenJobDetail={(role) => setDetailRole(role)}
            onOpenPortalsTab={() => setActiveTab("portals")}
          />
        )}

        {activeTab === "queue" && (
          <QueueView
            roles={roles}
            ctcConfig={ctcConfig}
            isHunting={isHunting}
            isImportingUrl={isImportingUrl}
            huntError={huntError}
            onTriggerHunt={handleTriggerHunt}
            onImportJobUrl={handleImportJobUrl}
            onApproveRole={handleApproveRole}
            onSkipRole={handleSkipRole}
            onOpenCtcAdjust={(role) => setAdjustingRole(role)}
            onOpenEmailDraft={(role) => setDraftingRole(role)}
            onOpenJobDetail={(role) => setDetailRole(role)}
            onApproveAllHighMatch={handleApproveAllHighMatch}
          />
        )}

        {activeTab === "applied" && (
          <ReportsView
            roles={roles}
            ctcConfig={ctcConfig}
            onOpenJobDetail={(role) => setDetailRole(role)}
            onConfirmSubmitted={handleConfirmSubmitted}
          />
        )}

        {activeTab === "portals" && (
          <PortalsView
            portals={portals}
            onRefreshPortal={() => {
              showToast(
                "Run `python backend/connect_portals.py --all` on your PC to authenticate real 2FA portal sessions."
              );
            }}
            onToggleNaukriAutoRefresh={(portalId) => {
              setPortals((prev) =>
                prev.map((p) =>
                  p.id === portalId
                    ? { ...p, autoRefreshEnabled: !p.autoRefreshEnabled }
                    : p
                )
              );
            }}
          />
        )}

        {activeTab === "blueprint" && <BlueprintView />}
      </main>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0B0F17]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center px-1"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? "text-cyan-300" : "text-slate-400"
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-cyan-400 text-slate-950 font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium tracking-tight">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      <CtcAdjustModal
        role={adjustingRole}
        ctcConfig={ctcConfig}
        onClose={() => setAdjustingRole(null)}
        onSave={handleSaveCtcAdjustment}
      />

      <EmailDraftModal
        role={draftingRole}
        ctcConfig={ctcConfig}
        onClose={() => setDraftingRole(null)}
        onSendAndApply={(roleId) => handleApproveRole(roleId, true)}
      />

      <JobDetailModal
        role={detailRole}
        ctcConfig={ctcConfig}
        onClose={() => setDetailRole(null)}
        onApprove={(roleId) => handleApproveRole(roleId, false)}
        onAdjustCtc={(role) => setAdjustingRole(role)}
        onDraftEmail={(role) => setDraftingRole(role)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 max-w-sm rounded-xl bg-[#141C2A] border border-cyan-400/40 px-4 py-3 text-xs font-medium text-slate-100 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
