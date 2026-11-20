import type {
  CompanyTier,
  CtcBreakdown,
  CtcConfig,
  JobRole,
  SeniorityLevel,
} from "../types";

export const TIER_MULTIPLIERS: Record<
  CompanyTier,
  { label: string; shortLabel: string; factor: number }
> = {
  faang_global: {
    label: "FAANG / Global Big Tech",
    shortLabel: "Global Big Tech",
    factor: 1.48,
  },
  tier1_vc_startup: {
    label: "Tier-1 VC Startup",
    shortLabel: "Tier-1 Startup",
    factor: 1.35,
  },
  enterprise_mnc: {
    label: "Enterprise / Fortune MNC",
    shortLabel: "Enterprise MNC",
    factor: 1.22,
  },
  mid_size_product: {
    label: "Mid-Size Product Co.",
    shortLabel: "Mid-Size Product",
    factor: 1.15,
  },
  early_seed: {
    label: "Early-Stage / Seed",
    shortLabel: "Seed Startup",
    factor: 1.08,
  },
};

export const LOCATION_MULTIPLIERS: Record<string, number> = {
  Mumbai: 1.1,
  Bengaluru: 1.08,
  "Delhi NCR": 1.05,
  Gurugram: 1.05,
  Hyderabad: 1.02,
  Pune: 1.0,
  Chennai: 1.0,
  "Remote (India)": 0.98,
  Remote: 0.98,
};

export const SENIORITY_MULTIPLIERS: Record<SeniorityLevel, number> = {
  "Mid-Level (SDE-2)": 0.94,
  "Senior (SDE-3)": 1.0,
  "Staff / Lead": 1.18,
  Principal: 1.32,
};

export function getLocationMultiplier(city: string): number {
  for (const [key, factor] of Object.entries(LOCATION_MULTIPLIERS)) {
    if (city.toLowerCase().includes(key.toLowerCase())) {
      return factor;
    }
  }
  return 1.0;
}

export function calculateDynamicCtc(
  role: Pick<
    JobRole,
    | "companyTier"
    | "location"
    | "seniority"
    | "requiresRelocation"
    | "jdMinLpa"
    | "jdMaxLpa"
    | "overrideCtcLpa"
  >,
  config: CtcConfig
): CtcBreakdown {
  const tierMeta = TIER_MULTIPLIERS[role.companyTier];
  const tierMultiplier = tierMeta.factor;
  const locationMultiplier = getLocationMultiplier(role.location);
  const seniorityMultiplier = SENIORITY_MULTIPLIERS[role.seniority] ?? 1.0;
  const relocationFactor = role.requiresRelocation
    ? 1 + config.relocationBonusPct / 100
    : 1.0;

  if (typeof role.overrideCtcLpa === "number" && role.overrideCtcLpa > 0) {
    const manual = Math.round(role.overrideCtcLpa * 2) / 2;
    return {
      targetCtcLpa: manual,
      monthlyGrossLakhs: Number((manual / 12).toFixed(2)),
      tierMultiplier,
      locationMultiplier,
      seniorityMultiplier,
      relocationFactor,
      jdClamped: false,
      formulaSummary: `Manual Override · ${tierMeta.shortLabel} (${tierMultiplier.toFixed(2)}x) · ${role.location} (${locationMultiplier.toFixed(2)}x)`,
      rationale: `Manually locked to ₹${manual.toFixed(1)} LPA by candidate override above ₹${config.minFloorLpa} LPA floor.`,
    };
  }

  let rawTarget =
    config.currentCtcLpa *
    tierMultiplier *
    locationMultiplier *
    seniorityMultiplier *
    relocationFactor;

  let jdClamped = false;
  let jdNote = "";

  if (role.jdMinLpa && role.jdMaxLpa && role.jdMaxLpa > 0) {
    const optimalBandAnchor = role.jdMinLpa + (role.jdMaxLpa - role.jdMinLpa) * 0.78;
    if (rawTarget > role.jdMaxLpa) {
      rawTarget = Math.max(config.minFloorLpa, role.jdMaxLpa);
      jdClamped = true;
      jdNote = `Anchored to JD upper band (₹${role.jdMinLpa}–${role.jdMaxLpa} LPA)`;
    } else if (rawTarget < optimalBandAnchor && optimalBandAnchor <= config.maxCeilingLpa) {
      rawTarget = (rawTarget + optimalBandAnchor) / 2;
      jdNote = `Positioned at 78th percentile of JD band (₹${role.jdMinLpa}–${role.jdMaxLpa} LPA)`;
    }
  }

  const bounded = Math.min(
    config.maxCeilingLpa,
    Math.max(config.minFloorLpa, rawTarget)
  );
  // Round to nearest 0.5 LPA for crisp recruiter negotiations
  const targetCtcLpa = Math.round(bounded * 2) / 2;
  const monthlyGrossLakhs = Number((targetCtcLpa / 12).toFixed(2));

  const parts = [
    `${tierMeta.shortLabel} (${tierMultiplier.toFixed(2)}x)`,
    `${role.location} (${locationMultiplier.toFixed(2)}x)`,
  ];
  if (seniorityMultiplier !== 1.0) {
    parts.push(`${role.seniority} (${seniorityMultiplier.toFixed(2)}x)`);
  }
  if (role.requiresRelocation) {
    parts.push(`Relocation (+${config.relocationBonusPct}%)`);
  }

  const formulaSummary = parts.join(" + ");
  const rationale = [
    `${tierMeta.label} multiplier (${tierMultiplier.toFixed(2)}x) on ₹${config.currentCtcLpa} LPA base`,
    `${role.location} CoL adjustment (${locationMultiplier.toFixed(2)}x)`,
    role.requiresRelocation
      ? `+${config.relocationBonusPct}% relocation buffer from ${config.homeCity}`
      : null,
    jdNote || null,
  ]
    .filter(Boolean)
    .join("; ") + ".";

  return {
    targetCtcLpa,
    monthlyGrossLakhs,
    tierMultiplier,
    locationMultiplier,
    seniorityMultiplier,
    relocationFactor,
    jdClamped,
    rationale,
    formulaSummary,
  };
}
