import React, { useEffect, useState } from "react";
import { X, Loader2, Send, Copy, Check, Paperclip } from "lucide-react";
import type { CtcConfig, JobRole } from "../types";
import { calculateDynamicCtc } from "../utils/ctcEngine";

interface EmailDraftModalProps {
  role: JobRole | null;
  ctcConfig: CtcConfig;
  onClose: () => void;
  onSendAndApply: (roleId: string) => void;
}

export const EmailDraftModal: React.FC<EmailDraftModalProps> = ({
  role,
  ctcConfig,
  onClose,
  onSendAndApply,
}) => {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!role) return;
    const ctc = calculateDynamicCtc(role, ctcConfig);
    let cancelled = false;

    const loadDraft = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/agent/draft-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: {
              ...role,
              targetCtcLpa: ctc.targetCtcLpa,
            },
            targetCtcLpa: ctc.targetCtcLpa,
            rationale: role.customRationale || ctc.rationale,
            noticePeriodDays: ctcConfig.noticePeriodDays,
            resumeFileName: ctcConfig.resumeFileName,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not draft recruiter email");
        }
        if (!cancelled) {
          setSubject(data.subject || `Application: ${role.title} — ${role.company}`);
          setBody(data.body || "");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to generate email draft"
          );
          setSubject(`Application for ${role.title} (${role.location}) — ${ctcConfig.noticePeriodDays}d Notice`);
          setBody(
            `Hi ${role.recruiterName || "Hiring Team"},\n\nI am writing to express my interest in the ${role.title} position at ${role.company} (${role.location}). My background aligns closely with your stack (${role.skillsMatched.join(", ")}).\n\nFor transparency on expectations, my target compensation for this role is ₹${ctc.targetCtcLpa.toFixed(1)} LPA, and my notice period is ${ctcConfig.noticePeriodDays} days. I have attached ${ctcConfig.resumeFileName} for your review.\n\nBest regards,\nNilesh Chikhle`
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadDraft();
    return () => {
      cancelled = true;
    };
  }, [role, ctcConfig]);

  if (!role) return null;
  const ctc = calculateDynamicCtc(role, ctcConfig);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-modal-title"
    >
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-[#0F141D] border border-white/10 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div>
            <h2
              id="email-modal-title"
              className="text-base font-semibold text-slate-100"
            >
              Recruiter Outreach Email
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              To: {role.recruiterEmail || `hiring@${role.company.toLowerCase().replace(/\s+/g, "")}.com`} · Target CTC: ₹{ctc.targetCtcLpa.toFixed(1)} LPA
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email composer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[68vh] overflow-y-auto">
          {error && (
            <p className="text-xs text-amber-300">
              AI draft fallback active: {error}
            </p>
          )}

          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-cyan-300" />
              <span className="text-xs">
                Drafting personalized recruiter email with ₹
                {ctc.targetCtcLpa.toFixed(1)} LPA target...
              </span>
            </div>
          ) : (
            <>
              <label className="block">
                <span className="text-xs font-medium text-slate-400">
                  Subject
                </span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1.5 w-full h-11 rounded-xl bg-[#151C28] border border-white/10 px-3.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-400">
                  Email Body
                </span>
                <textarea
                  rows={9}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="mt-1.5 w-full rounded-xl bg-[#151C28] border border-white/10 p-3.5 text-sm text-slate-100 leading-relaxed focus:outline-none focus:border-cyan-400"
                />
              </label>

              <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                <Paperclip className="w-3.5 h-3.5 text-cyan-300" />
                Attachment: {ctcConfig.resumeFileName}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-white/8 bg-[#0B1018]">
          <button
            type="button"
            onClick={handleCopy}
            disabled={isLoading}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-white/10 text-xs font-medium text-slate-200 hover:bg-white/5 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Draft
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                onSendAndApply(role.id);
                onClose();
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Send Email &amp; Mark Applied
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
