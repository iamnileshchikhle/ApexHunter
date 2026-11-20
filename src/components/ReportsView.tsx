import React, { useMemo, useState } from "react";
import {
  Copy,
  Check,
  Download,
  Mail,
  FileCode2,
  Eye,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import type { CtcConfig, JobRole } from "../types";
import { calculateDynamicCtc } from "../utils/ctcEngine";
import { renderDailyReportHtml } from "../utils/reportRenderer";

interface ReportsViewProps {
  roles: JobRole[];
  ctcConfig: CtcConfig;
  onOpenJobDetail: (role: JobRole) => void;
  onConfirmSubmitted: (roleId: string, note: string) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  roles,
  ctcConfig,
  onOpenJobDetail,
  onConfirmSubmitted,
}) => {
  const [viewMode, setViewMode] = useState<"table" | "email_preview">("table");
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [digestDispatched, setDigestDispatched] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");

  const appliedRoles = useMemo(
    () => roles.filter((r) => r.status === "applied"),
    [roles]
  );

  const todayLabel = useMemo(() => {
    return new Date().toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }, []);

  const renderedHtml = useMemo(
    () => renderDailyReportHtml(appliedRoles, ctcConfig, todayLabel),
    [appliedRoles, ctcConfig, todayLabel]
  );

  const avgCtc = useMemo(() => {
    if (appliedRoles.length === 0) return 0;
    return (
      appliedRoles.reduce(
        (sum, r) => sum + calculateDynamicCtc(r, ctcConfig).targetCtcLpa,
        0
      ) / appliedRoles.length
    );
  }, [appliedRoles, ctcConfig]);

  const handleCopyHtml = async () => {
    await navigator.clipboard.writeText(renderedHtml);
    setCopiedHtml(true);
    setTimeout(() => setCopiedHtml(false), 1800);
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([renderedHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `talentpilot-daily-report-${new Date().toISOString().slice(0, 10)}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            Applied &amp; Daily Email Report
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {appliedRoles.length} tracked · Average Target CTC:{" "}
            <span className="font-mono tabular-nums text-cyan-300">
              ₹{avgCtc.toFixed(1)} LPA
            </span>{" "}
            · Honest verification audit trail
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#0F141D] border border-white/8">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === "table"
                  ? "bg-[#1A2434] text-cyan-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Submission Ledger
            </button>
            <button
              type="button"
              onClick={() => setViewMode("email_preview")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === "email_preview"
                  ? "bg-[#1A2434] text-cyan-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              HTML Digest Preview
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#151C28] hover:bg-[#1D2636] border border-white/10 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-cyan-300" />
            Download HTML
          </button>

          <button
            type="button"
            onClick={() => {
              setDigestDispatched(true);
              setTimeout(() => setDigestDispatched(false), 3000);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {digestDispatched ? (
              <>
                <Check className="w-3.5 h-3.5" />
                HTML Ready
              </>
            ) : (
              <>
                <Mail className="w-3.5 h-3.5" />
                Export Digest
              </>
            )}
          </button>
        </div>
      </div>

      {/* Honest 4-Layer Verification Guide */}
      <section className="rounded-2xl bg-[#0F141D] border border-white/8 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          Zero-Fake Verification Protocol
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-300">
          <div className="rounded-xl bg-[#0B1018] border border-white/6 p-3">
            <div className="font-semibold text-slate-100">
              1. Live Grounded URLs Only
            </div>
            <p className="mt-1 text-slate-400 leading-relaxed">
              Every job link comes verbatim from live Google Search grounding or
              a URL you paste—click it to verify the original posting.
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1018] border border-white/6 p-3">
            <div className="font-semibold text-slate-100">
              2. No Fake Confirmations
            </div>
            <p className="mt-1 text-slate-400 leading-relaxed">
              This web app never fakes Playwright receipts. Roles stay{" "}
              <span className="text-amber-300">Pending Submit</span> until you
              apply on the portal or via your local Playwright server.
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1018] border border-white/6 p-3">
            <div className="font-semibold text-slate-100">
              3. Self-Hosted Playwright Proof
            </div>
            <p className="mt-1 text-slate-400 leading-relaxed">
              When running <code className="text-cyan-300">apply_and_verify.py</code>{" "}
              on your PC, Playwright saves a post-submit PNG screenshot + DOM
              confirmation text in SQLite.
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1018] border border-white/6 p-3">
            <div className="font-semibold text-slate-100">
              4. Portal Applied History
            </div>
            <p className="mt-1 text-slate-400 leading-relaxed">
              Cross-check every real application directly in your LinkedIn,
              Naukri, Cutshort, Indeed Applied History or Gmail Sent folder.
            </p>
          </div>
        </div>
      </section>

      {viewMode === "table" ? (
        <section className="rounded-2xl bg-[#0F141D] border border-white/8 overflow-hidden">
          {appliedRoles.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No roles approved yet. Review a live job from{" "}
              <strong className="text-slate-200">Voice Hub</strong> or{" "}
              <strong className="text-slate-200">Queue</strong>, open its live
              link, and approve it to track your submission here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/8 text-[11px] font-medium text-slate-400 bg-[#0B1018]">
                    <th className="py-3.5 px-5">Company &amp; Position</th>
                    <th className="py-3.5 px-4">Location</th>
                    <th className="py-3.5 px-4">Source / Method</th>
                    <th className="py-3.5 px-4 text-right">Match</th>
                    <th className="py-3.5 px-4 text-right">Target CTC</th>
                    <th className="py-3.5 px-5">Submission Status &amp; Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-sm">
                  {appliedRoles.map((role) => {
                    const ctc = calculateDynamicCtc(role, ctcConfig);
                    const isConfirmed =
                      role.submissionState === "user_confirmed_submitted" ||
                      role.submissionState === "playwright_verified";
                    return (
                      <tr
                        key={role.id}
                        className="hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-4 px-5 align-top">
                          <div className="font-semibold text-slate-100">
                            {role.company}
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5">
                            {role.title}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                            <span className="font-mono text-slate-500">
                              {role.appliedAt || "Approved today"}
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenJobDetail(role)}
                              className="text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
                            >
                              View JD
                            </button>
                            <a
                              href={role.portalJobUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 transition-colors"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Open Live Posting
                            </a>
                          </div>
                        </td>
                        <td className="py-4 px-4 align-top text-xs text-slate-300 whitespace-nowrap">
                          <div>{role.location}</div>
                          <div className="text-slate-500 mt-0.5">
                            {role.workMode}
                          </div>
                        </td>
                        <td className="py-4 px-4 align-top text-xs text-slate-300 whitespace-nowrap">
                          <div>{role.portal}</div>
                          <div className="text-slate-500 mt-0.5">
                            {role.groundedVia}
                          </div>
                        </td>
                        <td className="py-4 px-4 align-top text-right font-mono tabular-nums font-semibold text-emerald-400">
                          {role.matchScore}%
                        </td>
                        <td className="py-4 px-4 align-top text-right font-mono tabular-nums font-semibold text-cyan-300 whitespace-nowrap">
                          ₹{ctc.targetCtcLpa.toFixed(1)} LPA
                        </td>
                        <td className="py-4 px-5 align-top text-xs text-slate-400 max-w-sm leading-relaxed space-y-2">
                          <div
                            className={`font-mono text-[11px] font-semibold ${
                              isConfirmed ? "text-emerald-400" : "text-amber-300"
                            }`}
                          >
                            {isConfirmed
                              ? "Confirmed Submitted"
                              : "Approved · Open Live Link to Submit"}
                          </div>

                          {role.verificationNote && (
                            <div className="text-[11px] font-mono text-slate-300">
                              Receipt / Note: {role.verificationNote}
                            </div>
                          )}

                          <div>{role.customRationale || ctc.rationale}</div>

                          {!isConfirmed && confirmingId !== role.id && (
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                              <a
                                href={role.portalJobUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Apply on {role.portal}
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingId(role.id);
                                  setNoteInput("");
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Mark Confirmed Submitted
                              </button>
                            </div>
                          )}

                          {confirmingId === role.id && (
                            <div className="pt-1 flex items-center gap-2">
                              <input
                                type="text"
                                value={noteInput}
                                onChange={(e) => setNoteInput(e.target.value)}
                                placeholder="Optional receipt / email confirmation note"
                                className="flex-1 h-8 rounded-lg bg-[#151C28] border border-white/10 px-2.5 text-[11px] text-slate-100 focus:outline-none focus:border-cyan-400"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  onConfirmSubmitted(
                                    role.id,
                                    noteInput.trim() || "Verified on portal"
                                  );
                                  setConfirmingId(null);
                                }}
                                className="h-8 px-3 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px] cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          )}

                          {isConfirmed && (
                            <div className="pt-1">
                              <a
                                href={role.portalAppliedHistoryUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 font-medium"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Verify in {role.portal} Applied History
                              </a>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl bg-[#0F141D] border border-white/8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/8 bg-[#0B1018]">
            <div className="text-xs text-slate-300">
              Rendered Jinja2 Output ·{" "}
              <span className="font-mono text-slate-400">
                backend/templates/daily_report.html
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyHtml}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedHtml ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  HTML Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Raw HTML
                </>
              )}
            </button>
          </div>
          <div className="p-4 bg-[#070A0F]">
            <iframe
              title="Daily Email Report Preview"
              srcDoc={renderedHtml}
              className="w-full h-[540px] rounded-xl border border-white/8 bg-[#0B0F17]"
            />
          </div>
        </section>
      )}
    </div>
  );
};
