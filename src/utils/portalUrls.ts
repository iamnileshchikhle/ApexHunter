import type { PortalName } from "../types";

/**
 * Generates a direct web/Universal-Link URL for the respective job portal app
 * (Cutshort, LinkedIn, Naukri, Indeed). On iOS and Android, opening these HTTPS
 * URLs triggers Universal Links / App Links directly into the installed native app.
 */
export function buildPortalJobUrl(
  portal: PortalName,
  company: string,
  title: string,
  location: string
): string {
  const query = encodeURIComponent(`${company} ${title}`.trim());
  const city = encodeURIComponent(location.replace(/\(India\)/i, "").trim());

  switch (portal) {
    case "Cutshort":
      return `https://cutshort.io/jobs?search=${query}`;
    case "LinkedIn":
      return `https://www.linkedin.com/jobs/search/?keywords=${query}&location=${city}`;
    case "Naukri": {
      const slugRole = `${company}-${title}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const slugCity = location
        .replace(/\(India\)/i, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      return `https://www.naukri.com/${slugRole}-jobs-in-${slugCity || "india"}`;
    }
    case "Indeed":
      return `https://in.indeed.com/jobs?q=${query}&l=${city}`;
    default:
      return `https://www.linkedin.com/jobs/search/?keywords=${query}`;
  }
}

/**
 * Direct link to the candidate's own "Applied Jobs / Application History" page
 * inside each portal so they can independently verify every submitted application.
 */
export function buildPortalAppliedHistoryUrl(
  portal: PortalName,
  fallbackJobUrl?: string
): string {
  switch (portal) {
    case "Cutshort":
      return "https://cutshort.io/profile/applications";
    case "LinkedIn":
      return "https://www.linkedin.com/my-items/saved-jobs/?cardType=APPLIED";
    case "Naukri":
      return "https://www.naukri.com/myapply/historypage";
    case "Indeed":
      return "https://myjobs.indeed.com/applied";
    case "Company Careers":
      return fallbackJobUrl || "https://mail.google.com/mail/u/0/#sent";
    default:
      return fallbackJobUrl || "https://www.linkedin.com/my-items/saved-jobs/?cardType=APPLIED";
  }
}
