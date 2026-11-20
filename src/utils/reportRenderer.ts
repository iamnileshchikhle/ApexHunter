import type { CtcConfig, JobRole } from "../types";
import { calculateDynamicCtc } from "./ctcEngine";

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderDailyReportHtml(
  appliedRoles: JobRole[],
  ctcConfig: CtcConfig,
  dateLabel: string
): string {
  const enriched = appliedRoles.map((role) => {
    const ctc = calculateDynamicCtc(role, ctcConfig);
    return { role, ctc };
  });

  const avgCtc =
    enriched.length > 0
      ? (
          enriched.reduce((acc, item) => acc + item.ctc.targetCtcLpa, 0) /
          enriched.length
        ).toFixed(1)
      : "0.0";

  const rowsHtml = enriched
    .map(
      ({ role, ctc }) => `
            <tr style="border-bottom:1px solid #1E293B;">
              <td style="padding:12px 8px;vertical-align:top;">
                <div style="font-weight:700;color:#F8FAFC;">${escapeHtml(role.company)}</div>
                <div style="color:#CBD5E1;margin-top:2px;">${escapeHtml(role.title)}</div>
                <div style="color:#94A3B8;font-size:12px;margin-top:4px;">Rationale: ${escapeHtml(role.customRationale || ctc.rationale)}</div>
                <div style="color:${role.submissionState === "user_confirmed_submitted" || role.submissionState === "playwright_verified" ? "#10B981" : "#F59E0B"};font-size:11px;margin-top:4px;font-family:monospace;">Status: ${escapeHtml(
                  role.submissionState === "user_confirmed_submitted"
                    ? `Confirmed Submitted${role.verificationNote ? ` · ${role.verificationNote}` : ""}`
                    : role.submissionState === "playwright_verified"
                    ? `Playwright Verified${role.verificationNote ? ` · ${role.verificationNote}` : ""}`
                    : "Approved · Pending Portal / Local Playwright Submit"
                )}</div>
                <div style="margin-top:6px;font-size:12px;">
                  <a href="${escapeHtml(role.portalJobUrl)}" target="_blank" rel="noopener noreferrer" style="color:#22D3EE;text-decoration:none;margin-right:12px;">Open job (${escapeHtml(role.portal)}) &rarr;</a>
                  <a href="${escapeHtml(role.portalAppliedHistoryUrl)}" target="_blank" rel="noopener noreferrer" style="color:#10B981;text-decoration:none;">Verify in Applied History &rarr;</a>
                </div>
              </td>
              <td style="padding:12px 8px;vertical-align:top;color:#CBD5E1;">${escapeHtml(role.location)}<br /><span style="color:#94A3B8;font-size:12px;">${escapeHtml(role.workMode)}</span></td>
              <td style="padding:12px 8px;vertical-align:top;color:#CBD5E1;">${escapeHtml(role.portal)}<br /><span style="color:#94A3B8;font-size:12px;">${escapeHtml(role.method)}</span></td>
              <td style="padding:12px 8px;vertical-align:top;text-align:right;font-weight:700;color:#10B981;">${role.matchScore}%</td>
              <td style="padding:12px 8px;vertical-align:top;text-align:right;font-weight:700;color:#22D3EE;">₹${ctc.targetCtcLpa.toFixed(1)} LPA</td>
            </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ApexHunter Daily Job Agent Report — ${escapeHtml(dateLabel)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#0B0F17;color:#E2E8F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:760px;margin:0 auto;background-color:#111827;border:1px solid #1F2937;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;border-bottom:1px solid #1F2937;">
        <div style="font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;"><span style="color:#F8FAFC;">APEX</span><span style="color:#00F068;">HUNTER</span> <span style="color:#64748B;font-weight:500;">· DAILY DIGEST</span></div>
        <h1 style="margin:8px 0 4px;font-size:22px;color:#F8FAFC;">Application &amp; Dynamic CTC Summary</h1>
        <div style="font-size:13px;color:#94A3B8;">${escapeHtml(dateLabel)} · ${enriched.length} Tracked · Avg Target CTC: ₹${avgCtc} LPA</div>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 28px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="border-bottom:1px solid #334155;color:#94A3B8;text-align:left;">
              <th style="padding:10px 8px;">Company &amp; Position</th>
              <th style="padding:10px 8px;">Location</th>
              <th style="padding:10px 8px;">Portal / Method</th>
              <th style="padding:10px 8px;text-align:right;">Match</th>
              <th style="padding:10px 8px;text-align:right;">Target CTC</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;border-top:1px solid #1F2937;font-size:12px;color:#64748B;">
        Dispatched by TalentPilot · Resume attached: ${escapeHtml(ctcConfig.resumeFileName)} · Notice: ${ctcConfig.noticePeriodDays} days
      </td>
    </tr>
  </table>
</body>
</html>`;
}
