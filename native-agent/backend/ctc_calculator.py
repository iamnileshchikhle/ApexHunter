"""Dynamic CTC Calculation Engine (INR LPA) for ApexHunter."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Optional
import yaml


@dataclass
class JobPricingInput:
    company: str
    title: str
    company_tier: str            # faang_global | tier1_vc_startup | enterprise_mnc | mid_size_product | early_seed
    location: str                # Mumbai, Bengaluru, Pune, Remote (India), etc.
    seniority: str = "Senior (SDE-3)"
    requires_relocation: bool = False
    jd_min_lpa: Optional[float] = None
    jd_max_lpa: Optional[float] = None
    manual_override_lpa: Optional[float] = None


@dataclass
class CTCPricingResult:
    target_ctc_lpa: float
    monthly_gross_lakhs: float
    tier_multiplier: float
    location_multiplier: float
    seniority_multiplier: float
    relocation_factor: float
    jd_clamped: bool
    formula_summary: str
    rationale: str


class DynamicCTCCalculator:
    def __init__(self, config_path: str | Path = "config.yaml") -> None:
        with open(config_path, "r", encoding="utf-8") as fh:
            full_cfg = yaml.safe_load(fh)
        self.rules = full_cfg["ctc_rules"]
        self.home_city = full_cfg["candidate"].get("home_city", "Pune")

    def _resolve_location_multiplier(self, location: str) -> float:
        col_map: dict[str, float] = self.rules.get("location_col_multipliers", {})
        loc_lower = location.lower()
        for city, mult in col_map.items():
            if city.lower() in loc_lower:
                return float(mult)
        return 1.00

    @staticmethod
    def _round_half_lpa(value: float) -> float:
        return round(value * 2.0) / 2.0

    def calculate(self, job: JobPricingInput) -> CTCPricingResult:
        tier_map: dict[str, float] = self.rules["tier_multipliers"]
        sen_map: dict[str, float] = self.rules["seniority_multipliers"]

        tier_mult = float(tier_map.get(job.company_tier, 1.15))
        loc_mult = self._resolve_location_multiplier(job.location)
        sen_mult = float(sen_map.get(job.seniority, 1.00))
        reloc_pct = float(self.rules.get("relocation_bonus_pct", 8.0))
        reloc_factor = 1.0 + (reloc_pct / 100.0) if job.requires_relocation else 1.0

        min_floor = float(self.rules["min_floor_lpa"])
        max_ceiling = float(self.rules["max_ceiling_lpa"])
        current_ctc = float(self.rules["current_ctc_lpa"])

        if job.manual_override_lpa and job.manual_override_lpa > 0:
            locked = self._round_half_lpa(job.manual_override_lpa)
            return CTCPricingResult(
                target_ctc_lpa=locked,
                monthly_gross_lakhs=round(locked / 12.0, 2),
                tier_multiplier=tier_mult,
                location_multiplier=loc_mult,
                seniority_multiplier=sen_mult,
                relocation_factor=reloc_factor,
                jd_clamped=False,
                formula_summary=f"Manual Override · {job.company_tier} ({tier_mult:.2f}x) · {job.location} ({loc_mult:.2f}x)",
                rationale=f"Candidate locked Target CTC to ₹{locked:.1f} LPA (above ₹{min_floor:.1f} LPA floor).",
            )

        raw_target = current_ctc * tier_mult * loc_mult * sen_mult * reloc_factor
        jd_clamped = False
        jd_note = ""

        if job.jd_min_lpa and job.jd_max_lpa and job.jd_max_lpa > 0:
            pct = float(self.rules.get("jd_upper_band_percentile", 0.78))
            anchor = job.jd_min_lpa + (job.jd_max_lpa - job.jd_min_lpa) * pct
            if raw_target > job.jd_max_lpa:
                raw_target = max(min_floor, job.jd_max_lpa)
                jd_clamped = True
                jd_note = f"Clamped to JD upper ceiling (₹{job.jd_min_lpa:.0f}-{job.jd_max_lpa:.0f} LPA)"
            elif raw_target < anchor <= max_ceiling:
                raw_target = (raw_target + anchor) / 2.0
                jd_note = f"Anchored near 78th pct of JD band (₹{job.jd_min_lpa:.0f}-{job.jd_max_lpa:.0f} LPA)"

        bounded = min(max_ceiling, max(min_floor, raw_target))
        final_ctc = self._round_half_lpa(bounded)

        parts = [f"{job.company_tier} ({tier_mult:.2f}x)", f"{job.location} ({loc_mult:.2f}x)"]
        if sen_mult != 1.0:
            parts.append(f"{job.seniority} ({sen_mult:.2f}x)")
        if job.requires_relocation:
            parts.append(f"Relocation (+{reloc_pct:.0f}%)")

        rationale_chunks = [
            f"Base ₹{current_ctc:.1f} LPA scaled by {job.company_tier} ({tier_mult:.2f}x) and {job.location} CoL ({loc_mult:.2f}x)",
            f"+{reloc_pct:.0f}% relocation buffer from {self.home_city}" if job.requires_relocation else "",
            jd_note,
        ]
        rationale = "; ".join(c for c in rationale_chunks if c) + "."

        return CTCPricingResult(
            target_ctc_lpa=final_ctc,
            monthly_gross_lakhs=round(final_ctc / 12.0, 2),
            tier_multiplier=tier_mult,
            location_multiplier=loc_mult,
            seniority_multiplier=sen_mult,
            relocation_factor=reloc_factor,
            jd_clamped=jd_clamped,
            formula_summary=" + ".join(parts),
            rationale=rationale,
        )


if __name__ == "__main__":
    calc = DynamicCTCCalculator("config.yaml")
    sample = JobPricingInput(
        company="Sample Product Co",
        title="Senior Full-Stack Engineer",
        company_tier="tier1_vc_startup",
        location="Mumbai",
        seniority="Senior (SDE-3)",
        requires_relocation=False,
        jd_min_lpa=16.0,
        jd_max_lpa=21.0,
    )
    print(calc.calculate(sample))
