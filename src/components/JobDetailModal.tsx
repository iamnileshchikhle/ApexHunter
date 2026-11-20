import React from "react";
import {
  X,
  ExternalLink,
  Check,
  SlidersHorizontal,
  Mail,
  MapPin,
  Briefcase,
  Paperclip,
  Clock,
} from "lucide-react";
import type { CtcConfig, JobRole } from "../types";
import { calculateDynamicCtc } from "../utils/ctcEngine";

interface JobDetailModalProps {
  role: JobRole | null;
  ctcConfig: CtcConfig;
  onClose: () => void;
  onApprove: (roleId: string) => void;
  onAdjustCtc: (role: JobRole) => void;
  onDraftEmail: (role: JobRole) => void;
}

export const JobDetailModal: React.FC<JobDetailModalProps> = ({
  role,
  ctcConfig,
  onClose,
  onApprove,
  onAdjustCtc,
  onDraftEmail,
}) => {
  if (!role) return null;
  const ctc = calculateDynamicCtc(role, ctcConfig);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-detail-title"
    >
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-[#0F141D] border border-white/10 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/8">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#1A2434] border border-white/10 flex items-center justify-center font-display font-bold text-base text-slate-100 shrink-0">
              {role.companyInitials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h2
                  id="job-detail-title"
                  className="text-lg font-bold text-slate-100"
                >
                  {role.company}
                </h2>
                <span className="text-xs font-mono text-cyan-300">
                  · {role.portal}
                </span>
                <span className="text-xs text-slate-500">· {role.postedAgo}</span>
              </div>
              <p className="text-sm font-medium text-slate-200 mt-0.5">
                {role.title}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-500" />
                  {role.location} · {role.workModeDetail}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                  {role.seniority}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close job details"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable JD Body */}
        <div className="px-6 py-5 space-y-5 max-h-[65vh] overflow-y-auto">
          {/* Match & Target CTC Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#0B1018] border border-white/8">
            <div>
              <div className="text-[11px] text-slate-400">Semantic Match</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-400">
                {role.matchScore}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Target CTC Set</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-cyan-300">
                ₹{ctc.targetCtcLpa.toFixed(1)} LPA
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">JD Salary Band</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-100">
                {role.jdMinLpa && role.jdMaxLpa
                  ? `₹${role.jdMinLpa}–${role.jdMaxLpa} LPA`
                  : "Not disclosed"}
              </div>
            </div>
          </div>

          {/* Full Role Description */}
          <div>
            <h3 className="text-xs font-semibold text-slate-300">
              Job Description
            </h3>
            <p className="mt-2 text-sm text-slate-200 leading-relaxed">
              {role.description}
            </p>
          </div>

          {/* Key Responsibilities / Highlights */}
          {role.highlights && role.highlights.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-300">
                Key Responsibilities &amp; Scope
              </h3>
              <ul className="mt-2 space-y-2 text-sm text-slate-300">
                {role.highlights.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* CTC Pricing Rationale */}
          <div className="pt-4 border-t border-white/8">
            <h3 className="text-xs font-semibold text-slate-300">
              Dynamic CTC Calculation Rationale
            </h3>
            <p className="mt-1.5 text-xs font-mono text-emerald-400">
              {ctc.formulaSummary}
            </p>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              {role.customRationale || ctc.rationale}
            </p>
          </div>

          {/* Skills & Submission Metadata */}
          <div className="pt-4 border-t border-white/8 space-y-2 text-xs text-slate-400">
            <div>
              <span className="text-slate-500">Matched skills: </span>
              <span className="text-slate-200">
                {role.skillsMatched.join(" · ")}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
              <span className="inline-flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                {ctcConfig.resumeFileName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                Notice: {ctcConfig.noticePeriodDays} days
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions including Direct Redirect to Respective Portal App */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-6 py-4 border-t border-white/8 bg-[#0B1018]">
          <a
            href={role.portalJobUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-cyan-400/40 text-xs font-semibold text-cyan-300 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open in {role.portal}
          </a>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onAdjustCtc(role);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
              Adjust CTC
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDraftEmail(role);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5 text-emerald-400" />
              Draft Email
            </button>
            {role.status === "queued" && (
              <button
                type="button"
                onClick={() => {
                  onApprove(role.id);
                  onClose();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                Apply Now
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
