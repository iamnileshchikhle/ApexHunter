import React from "react";

interface ApexHunterIconProps {
  className?: string;
}

/**
 * Square dark-obsidian squircle icon matching /public/favicon.svg
 */
export const ApexHunterIcon: React.FC<ApexHunterIconProps> = ({
  className = "w-8 h-8",
}) => (
  <img
    src="/favicon.svg"
    alt="ApexHunter icon"
    className={`${className} rounded-lg shrink-0 select-none`}
  />
);

/**
 * Circular radar-reticle emblem used in the horizontal ApexHunter logo lockup
 */
const ApexHunterRadarMark: React.FC<{ className?: string }> = ({
  className = "w-9 h-9",
}) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`${className} shrink-0 select-none`}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="ahLogoAura" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#00F56B" stopOpacity="0.22" />
        <stop offset="72%" stopColor="#00F068" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#00F068" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ahWingL" x1="18" y1="68" x2="60" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#00F56B" stopOpacity="0.95" />
        <stop offset="100%" stopColor="#078D4F" stopOpacity="0.55" />
      </linearGradient>
      <linearGradient id="ahWingR" x1="60" y1="50" x2="102" y2="68" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#087E4A" stopOpacity="0.62" />
        <stop offset="100%" stopColor="#00E065" stopOpacity="0.35" />
      </linearGradient>
      <linearGradient id="ahSpine" x1="60" y1="24" x2="60" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="32%" stopColor="#34FF8D" />
        <stop offset="100%" stopColor="#00C853" stopOpacity="0.2" />
      </linearGradient>
    </defs>

    {/* Circular Radar Aura & Dashed Reticle */}
    <circle cx="60" cy="60" r="54" fill="url(#ahLogoAura)" />
    <circle
      cx="60"
      cy="60"
      r="49"
      stroke="#00F068"
      strokeOpacity="0.34"
      strokeWidth="1.5"
      strokeDasharray="4 6"
    />

    {/* 3-Layer Swept Chevron Wings */}
    <polygon points="60,30 28,45 34,56 60,44" fill="url(#ahWingL)" />
    <polygon points="60,30 92,45 86,56 60,44" fill="url(#ahWingR)" />

    <polygon points="60,42 20,60 27,72 60,57" fill="url(#ahWingL)" />
    <polygon points="60,42 100,60 93,72 60,57" fill="url(#ahWingR)" />

    <polygon points="60,54 14,75 23,88 60,71" fill="url(#ahWingL)" />
    <polygon points="60,54 106,75 97,88 60,71" fill="url(#ahWingR)" />

    {/* Upper Falcon Spearhead */}
    <polygon
      points="60,14 48,35 60,43 72,35"
      fill="#05110B"
      stroke="#00F56B"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <circle cx="54" cy="32" r="1.6" fill="#00FF73" />
    <circle cx="66" cy="32" r="1.6" fill="#00FF73" />

    {/* Central Energy Spine */}
    <polygon points="60,24 65.5,41 60,62 54.5,41" fill="url(#ahSpine)" />

    {/* Lower Twin Shield Lobes */}
    <path
      d="M60 90 C50 100 41 95 44 82 L50 69 L60 85 Z"
      fill="#040D08"
      stroke="#00F56B"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M60 90 C70 100 79 95 76 82 L70 69 L60 85 Z"
      fill="#040D08"
      stroke="#00F56B"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />

    {/* Lower Diamond Core */}
    <polygon points="60,77 67,85 60,93 53,85" fill="#00F56B" />
    <circle cx="60" cy="85" r="2" fill="#FFFFFF" />
  </svg>
);

interface ApexHunterLogoProps {
  showTagline?: boolean;
}

export const ApexHunterLogo: React.FC<ApexHunterLogoProps> = ({
  showTagline = false,
}) => (
  <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
    <ApexHunterRadarMark className="w-9 h-9" />
    <span className="flex flex-col leading-none text-left">
      <span className="font-display text-base sm:text-[18px] font-extrabold tracking-[0.04em]">
        <span className="text-slate-100">APEX</span>
        <span className="text-[#00F068]">HUNTER</span>
      </span>
      {showTagline && (
        <span className="hidden lg:block mt-1 text-[8.5px] font-mono tracking-[0.16em] text-[#7FEAB0]/85 uppercase">
          Autonomous Execution · Dynamic CTC
        </span>
      )}
    </span>
  </span>
);
