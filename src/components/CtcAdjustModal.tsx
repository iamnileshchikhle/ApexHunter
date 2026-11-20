import React, { useEffect, useState } from "react";
import { X, RotateCcw, Check } from "lucide-react";
import type {
  CompanyTier,
  CtcConfig,
  JobRole,
  SeniorityLevel,
} from "../types";
import {
  calculateDynamicCtc,
  TIER_MULTIPLIERS,
} from "../utils/ctcEngine";

interface CtcAdjustModalProps {
  role: JobRole | null;
  ctcConfig: CtcConfig;
  onClose: () => void;
  onSave: (
    roleId: string,
    updates: Partial<JobRole>,
    updatedConfig?: Partial<CtcConfig>
  ) => void;
}

const SENIORITY_OPTIONS: SeniorityLevel[] = [
  "Mid-Level (SDE-2)",
  "Senior (SDE-3)",
  "Staff / Lead",
  "Principal",
];

export const CtcAdjustModal: React.FC<CtcAdjustModalProps> = ({
  role,
  ctcConfig,
  onClose,
  onSave,
}) => {
  const [companyTier, setCompanyTier] = useState<CompanyTier>("tier1_vc_startup");
  const [seniority, setSeniority] = useState<SeniorityLevel>("Senior (SDE-3)");
  const [requiresRelocation, setRequiresRelocation] = useState(false);
  const [currentCtcLpa, setCurrentCtcLpa] = useState(ctcConfig.currentCtcLpa);
  const [minFloorLpa, setMinFloorLpa] = useState(ctcConfig.minFloorLpa);
  const [useManualOverride, setUseManualOverride] = useState(false);
  const [manualCtc, setManualCtc] = useState(18.5);

  useEffect(() => {
    if (!role) return;
    setCompanyTier(role.companyTier);
    setSeniority(role.seniority);
    setRequiresRelocation(role.requiresRelocation);
    setCurrentCtcLpa(ctcConfig.currentCtcLpa);
    setMinFloorLpa(ctcConfig.minFloorLpa);
    if (typeof role.overrideCtcLpa === "number") {
      setUseManualOverride(true);
      setManualCtc(role.overrideCtcLpa);
    } else {
      const calc = calculateDynamicCtc(role, ctcConfig);
      setUseManualOverride(false);
      setManualCtc(calc.targetCtcLpa);
    }
  }, [role, ctcConfig]);

  if (!role) return null;

  const previewConfig: CtcConfig = {
    ...ctcConfig,
    currentCtcLpa,
    minFloorLpa,
  };

  const previewBreakdown = calculateDynamicCtc(
    {
      ...role,
      companyTier,
      seniority,
      requiresRelocation,
      overrideCtcLpa: useManualOverride ? manualCtc : undefined,
    },
    previewConfig
  );

  const handleApply = () => {
    onSave(
      role.id,
      {
        companyTier,
        seniority,
        requiresRelocation,
        overrideCtcLpa: useManualOverride ? manualCtc : undefined,
        customRationale: previewBreakdown.rationale,
      },
      {
        currentCtcLpa,
        minFloorLpa,
      }
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ctc-modal-title"
    >
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-[#0F141D] border border-white/10 overflow-hidden shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div>
            <h2
              id="ctc-modal-title"
              className="text-base font-semibold text-slate-100"
            >
              Dynamic CTC Pricing Engine
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {role.company} · {role.title} · {role.location}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CTC adjuster"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live output banner */}
        <div className="px-6 py-5 bg-[#0B1018] border-b border-white/8">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="text-xs text-slate-400">
                Calculated Target CTC
              </div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-cyan-300">
                ₹{previewBreakdown.targetCtcLpa.toFixed(1)} LPA
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Est. Monthly Gross</div>
              <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-100">
                ₹{previewBreakdown.monthlyGrossLakhs.toFixed(2)}L / mo
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs font-mono text-emerald-400">
            {previewBreakdown.formulaSummary}
          </p>
          <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
            {previewBreakdown.rationale}
          </p>
        </div>

        {/* Controls */}
        <div className="px-6 py-5 space-y-5 max-h-[60vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-300">
                Company Tier
              </span>
              <select
                value={companyTier}
                onChange={(e) => setCompanyTier(e.target.value as CompanyTier)}
                className="mt-1.5 w-full h-11 rounded-xl bg-[#151C28] border border-white/10 px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {Object.entries(TIER_MULTIPLIERS).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label} ({meta.factor.toFixed(2)}x)
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">
                Role Seniority
              </span>
              <select
                value={seniority}
                onChange={(e) => setSeniority(e.target.value as SeniorityLevel)}
                className="mt-1.5 w-full h-11 rounded-xl bg-[#151C28] border border-white/10 px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {SENIORITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Current Base CTC</span>
                <span className="font-mono tabular-nums text-cyan-300">
                  ₹{currentCtcLpa.toFixed(1)} LPA
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={30}
                step={0.5}
                value={currentCtcLpa}
                onChange={(e) => setCurrentCtcLpa(Number(e.target.value))}
                className="mt-2 w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Guardrail Min Floor</span>
                <span className="font-mono tabular-nums text-cyan-300">
                  ₹{minFloorLpa.toFixed(1)} LPA
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={32}
                step={0.5}
                value={minFloorLpa}
                onChange={(e) => setMinFloorLpa(Number(e.target.value))}
                className="mt-2 w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/8">
            <label className="flex items-center gap-3 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={requiresRelocation}
                onChange={(e) => setRequiresRelocation(e.target.checked)}
                className="w-4 h-4 rounded accent-cyan-400"
              />
              <span className="text-sm text-slate-200">
                Requires Relocation (+{ctcConfig.relocationBonusPct}% buffer)
              </span>
            </label>

            <label className="flex items-center gap-3 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={useManualOverride}
                onChange={(e) => setUseManualOverride(e.target.checked)}
                className="w-4 h-4 rounded accent-cyan-400"
              />
              <span className="text-sm text-slate-200">Manual CTC Lock</span>
            </label>
          </div>

          {useManualOverride && (
            <div className="pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Manual Target CTC Lock</span>
                <span className="font-mono tabular-nums text-cyan-300 font-semibold">
                  ₹{manualCtc.toFixed(1)} LPA
                </span>
              </div>
              <input
                type="range"
                min={ctcConfig.minFloorLpa}
                max={ctcConfig.maxCeilingLpa + 6}
                step={0.5}
                value={manualCtc}
                onChange={(e) => setManualCtc(Number(e.target.value))}
                className="mt-2 w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-white/8 bg-[#0B1018]">
          <button
            type="button"
            onClick={() => {
              setUseManualOverride(false);
              setCompanyTier(role.companyTier);
              setSeniority(role.seniority);
              setRequiresRelocation(role.requiresRelocation);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-medium text-slate-300 hover:text-slate-100 hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Formula
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-medium text-slate-300 border border-white/10 hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Check className="w-4 h-4" />
              Save ₹{previewBreakdown.targetCtcLpa.toFixed(1)} LPA
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
