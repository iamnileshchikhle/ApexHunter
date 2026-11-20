import React, { useMemo, useState } from "react";
import {
  Search,
  SlidersHorizontal,
  Check,
  X,
  Mail,
  Radar,
  Loader2,
  ExternalLink,
  FileText,
  Link2,
} from "lucide-react";
import type { CtcConfig, JobRole, PortalName } from "../types";
import { calculateDynamicCtc } from "../utils/ctcEngine";

interface QueueViewProps {
  roles: JobRole[];
  ctcConfig: CtcConfig;
  isHunting: boolean;
  isImportingUrl: boolean;
  huntError: string | null;
  onTriggerHunt: (city: string, roleQuery: string) => Promise<void>;
  onImportJobUrl: (url: string) => Promise<void>;
  onApproveRole: (roleId: string, sendEmail?: boolean) => void;
  onSkipRole: (roleId: string) => void;
  onOpenCtcAdjust: (role: JobRole) => void;
  onOpenEmailDraft: (role: JobRole) => void;
  onOpenJobDetail: (role: JobRole) => void;
  onApproveAllHighMatch: () => void;
}

const PORTAL_FILTERS: Array<"All" | PortalName> = [
  "All",
  "LinkedIn",
  "Naukri",
  "Cutshort",
  "Indeed",
  "Company Careers",
];

export const QueueView: React.FC<QueueViewProps> = ({
  roles,
  ctcConfig,
  isHunting,
  isImportingUrl,
  huntError,
  onTriggerHunt,
  onImportJobUrl,
  onApproveRole,
  onSkipRole,
  onOpenCtcAdjust,
  onOpenEmailDraft,
  onOpenJobDetail,
  onApproveAllHighMatch,
}) => {
  const [portalFilter, setPortalFilter] = useState<"All" | PortalName>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [huntCity, setHuntCity] = useState("Bengaluru");
  const [huntRole, setHuntRole] = useState("Senior Full-Stack Engineer");
  const [importUrl, setImportUrl] = useState("");
  const [showHuntBar, setShowHuntBar] = useState(true);

  const queuedRoles = useMemo(
    () => roles.filter((r) => r.status === "queued"),
    [roles]
  );

  const filteredRoles = useMemo(() => {
    return queuedRoles.filter((role) => {
      if (portalFilter !== "All" && role.portal !== portalFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${role.company} ${role.title} ${role.location} ${role.description} ${role.skillsMatched.join(" ")}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [queuedRoles, portalFilter, searchQuery]);

  const stats = useMemo(() => {
    const applied = roles.filter((r) => r.status === "applied");
    const allActive = [...queuedRoles, ...applied];
    const avgCtc =
      allActive.length > 0
        ? allActive.reduce(
            (sum, r) => sum + calculateDynamicCtc(r, ctcConfig).targetCtcLpa,
            0
          ) / allActive.length
        : 0;
    return {
      totalTargeted: allActive.length,
      queuedCount: queuedRoles.length,
      appliedCount: applied.length,
      avgCtc,
    };
  }, [roles, queuedRoles, ctcConfig]);

  const handleRunHunt = async (e: React.FormEvent) => {
    e.preventDefault();
    await onTriggerHunt(huntCity, huntRole);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUrl.trim() || isImportingUrl) return;
    await onImportJobUrl(importUrl.trim());
    setImportUrl("");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            Live Verified Job Queue
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            100% real listings retrieved via Google Search Grounding or Direct
            URL Import—zero fabricated sample jobs
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowHuntBar((v) => !v)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#151C28] hover:bg-[#1C2536] border border-white/10 text-xs font-semibold text-slate-100 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Radar className="w-4 h-4 text-cyan-300" />
            {showHuntBar ? "Hide Search Bar" : "Search Live Jobs"}
          </button>
          {queuedRoles.length > 0 && (
            <button
              type="button"
              onClick={onApproveAllHighMatch}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Check className="w-4 h-4" />
              Approve ≥ 88% Match
            </button>
          )}
        </div>
      </div>

      {/* Live KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#0F141D] border border-white/8 p-4">
          <div className="text-xs text-slate-400">Verified Listings</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-100">
            {stats.totalTargeted}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Live web URLs only
          </div>
        </div>
        <div className="rounded-xl bg-[#0F141D] border border-white/8 p-4">
          <div className="text-xs text-slate-400">Awaiting Approval</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-cyan-300">
            {stats.queuedCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Review link &amp; JD first
          </div>
        </div>
        <div className="rounded-xl bg-[#0F141D] border border-white/8 p-4">
          <div className="text-xs text-slate-400">Avg Target CTC</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-400">
            ₹{stats.avgCtc.toFixed(1)} LPA
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Floor ₹{ctcConfig.minFloorLpa.toFixed(0)} · Cap ₹
            {ctcConfig.maxCeilingLpa.toFixed(0)} LPA
          </div>
        </div>
        <div className="rounded-xl bg-[#0F141D] border border-white/8 p-4">
          <div className="text-xs text-slate-400">In Submission Tracker</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-100">
            {stats.appliedCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Verify in Applied tab
          </div>
        </div>
      </div>

      {/* Live Google-Grounded Search + Paste Real Job URL Bar */}
      {showHuntBar && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleRunHunt}
            className="lg:col-span-7 rounded-2xl bg-[#0F141D] border border-cyan-400/25 p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <label className="sm:col-span-4 block">
              <span className="text-xs font-medium text-slate-300">
                City / Region
              </span>
              <select
                value={huntCity}
                onChange={(e) => setHuntCity(e.target.value)}
                className="mt-1.5 w-full h-11 rounded-xl bg-[#151C28] border border-white/10 px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="Bengaluru">Bengaluru (1.08x CoL)</option>
                <option value="Mumbai">Mumbai (1.10x CoL)</option>
                <option value="Pune">Pune (1.00x CoL)</option>
                <option value="Hyderabad">Hyderabad (1.02x CoL)</option>
                <option value="Delhi NCR">Delhi NCR (1.05x CoL)</option>
                <option value="Remote India">Remote India (0.98x CoL)</option>
              </select>
            </label>
            <label className="sm:col-span-5 block">
              <span className="text-xs font-medium text-slate-300">
                Role Title (Live Web Search)
              </span>
              <input
                type="text"
                value={huntRole}
                onChange={(e) => setHuntRole(e.target.value)}
                className="mt-1.5 w-full h-11 rounded-xl bg-[#151C28] border border-white/10 px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </label>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={isHunting}
                className="w-full min-h-[44px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isHunting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Searching...
                  </>
                ) : (
                  "Search Live"
                )}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleImportSubmit}
            className="lg:col-span-5 rounded-2xl bg-[#0F141D] border border-white/10 p-5 flex flex-col justify-end gap-3"
          >
            <label className="block">
              <span className="text-xs font-medium text-slate-300">
                Or Paste Exact Job Posting URL
              </span>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="url"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://www.linkedin.com/jobs/view/..."
                  className="flex-1 h-11 rounded-xl bg-[#151C28] border border-white/10 px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={isImportingUrl || !importUrl.trim()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-cyan-400/40 text-cyan-300 font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  {isImportingUrl ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    "Import"
                  )}
                </button>
              </div>
            </label>
          </form>
        </div>
      )}

      {huntError && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 px-4 py-3 text-xs text-rose-200">
          {huntError}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F141D] border border-white/8 overflow-x-auto">
          {PORTAL_FILTERS.map((portal) => (
            <button
              key={portal}
              type="button"
              onClick={() => setPortalFilter(portal)}
              className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                portalFilter === portal
                  ? "bg-[#1A2434] text-cyan-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {portal}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter company, skill, city..."
            className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#0F141D] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>
      </div>

      {/* Role Queue List */}
      {isHunting && filteredRoles.length === 0 ? (
        <div className="rounded-2xl bg-[#0F141D] border border-white/8 p-10 flex flex-col items-center gap-3 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-cyan-300" />
          <p className="text-sm font-medium text-slate-200">
            Querying Google Search Grounding for live roles in {huntCity}...
          </p>
          <p className="text-xs text-slate-400">
            Extracting real job URLs, full descriptions, and required stacks.
          </p>
        </div>
      ) : filteredRoles.length === 0 ? (
        <div className="rounded-2xl bg-[#0F141D] border border-white/8 p-10 text-center">
          <p className="text-sm font-medium text-slate-200">
            No live roles match your current filter.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Run a Live Google Search above or paste any real job posting URL to
            import it directly.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRoles.map((role) => {
            const ctc = calculateDynamicCtc(role, ctcConfig);
            return (
              <article
                key={role.id}
                className="rounded-2xl bg-[#0F141D] border border-white/8 p-5 hover:border-white/15 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Left: Real Grounded Role Details */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#1A2434] border border-white/8 flex items-center justify-center font-display font-bold text-sm text-slate-100 shrink-0">
                      {role.companyInitials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h2 className="text-base font-bold text-slate-100">
                          {role.company}
                        </h2>
                        <span className="text-xs font-mono text-cyan-300">
                          · {role.portal}
                        </span>
                        <span className="text-xs text-emerald-400">
                          · {role.groundedVia}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-200 mt-0.5">
                        {role.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {role.location} · {role.workModeDetail}
                        {role.jdMinLpa && role.jdMaxLpa
                          ? ` · Disclosed JD Band: ₹${role.jdMinLpa}–${role.jdMaxLpa} LPA`
                          : " · Salary not disclosed on posting"}
                      </p>
                      <p className="text-xs text-slate-200 mt-2.5 max-w-2xl leading-relaxed">
                        {role.description}
                      </p>
                      {role.highlights && role.highlights.length > 0 && (
                        <ul className="mt-2 space-y-1 text-xs text-slate-300 max-w-2xl">
                          {role.highlights.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 w-1 h-1 rounded-full bg-cyan-400 shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                        <span className="font-mono text-emerald-400/90">
                          {ctc.formulaSummary}
                        </span>
                        <a
                          href={role.portalJobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-cyan-300 hover:text-cyan-200 transition-colors max-w-xs truncate"
                          title={role.portalJobUrl}
                        >
                          <Link2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {role.sourceTitle || role.portalJobUrl}
                          </span>
                        </a>
                        <a
                          href={role.portalJobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Verify Live Posting
                        </a>
                        <button
                          type="button"
                          onClick={() => onOpenJobDetail(role)}
                          className="inline-flex items-center gap-1 font-medium text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Full JD Modal
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right: Match + CTC + Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/8">
                    <div className="flex items-center gap-6 sm:pr-4 sm:border-r sm:border-white/8">
                      <div>
                        <div className="text-[11px] text-slate-400">Match</div>
                        <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
                          {role.matchScore}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">
                          Target CTC
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-cyan-300">
                          ₹{ctc.targetCtcLpa.toFixed(1)} LPA
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onApproveRole(role.id, false)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenCtcAdjust(role)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
                        CTC
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEmailDraft(role)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5 text-emerald-400" />
                        Email
                      </button>
                      <button
                        type="button"
                        onClick={() => onSkipRole(role.id)}
                        aria-label={`Skip ${role.company}`}
                        className="min-h-[44px] min-w-[44px] rounded-xl bg-[#161E2B] hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/30 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
