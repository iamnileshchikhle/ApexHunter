export type PortalName =
  | "Cutshort"
  | "LinkedIn"
  | "Naukri"
  | "Indeed"
  | "Company Careers";

export type CompanyTier =
  | "tier1_vc_startup"
  | "faang_global"
  | "enterprise_mnc"
  | "mid_size_product"
  | "early_seed";

export type WorkMode = "Hybrid" | "On-site" | "Remote";

export type ApplicationMethod =
  | "Playwright Auto-Fill"
  | "Direct Recruiter Email"
  | "Easy Apply DOM"
  | "Direct Portal Apply";

export type SeniorityLevel =
  | "Mid-Level (SDE-2)"
  | "Senior (SDE-3)"
  | "Staff / Lead"
  | "Principal";

export type ApprovalStatus = "queued" | "applied" | "skipped";

export type SubmissionState =
  | "approved_open_portal"
  | "user_confirmed_submitted"
  | "playwright_verified";

export interface CtcConfig {
  currentCtcLpa: number;
  baseExpectedLpa: number;
  minFloorLpa: number;
  maxCeilingLpa: number;
  relocationBonusPct: number;
  homeCity: string;
  noticePeriodDays: number;
  resumeFileName: string;
}

export interface CtcBreakdown {
  targetCtcLpa: number;
  monthlyGrossLakhs: number;
  tierMultiplier: number;
  locationMultiplier: number;
  seniorityMultiplier: number;
  relocationFactor: number;
  jdClamped: boolean;
  rationale: string;
  formulaSummary: string;
}

export interface JobRole {
  id: string;
  company: string;
  companyInitials: string;
  title: string;
  portal: PortalName;
  location: string;
  workMode: WorkMode;
  workModeDetail: string;
  matchScore: number;
  companyTier: CompanyTier;
  seniority: SeniorityLevel;
  jdMinLpa?: number;
  jdMaxLpa?: number;
  requiresRelocation: boolean;
  recruiterEmail?: string;
  recruiterName?: string;
  method: ApplicationMethod;
  portalJobUrl: string;
  portalAppliedHistoryUrl: string;
  sourceTitle?: string;
  groundedVia: "Google Search Live" | "Direct URL Import";
  description: string;
  highlights: string[];
  skillsMatched: string[];
  postedAgo: string;
  status: ApprovalStatus;
  submissionState?: SubmissionState;
  overrideCtcLpa?: number;
  appliedAt?: string;
  emailSent?: boolean;
  customRationale?: string;
  verificationNote?: string;
}

export interface PortalSession {
  id: string;
  portal: Exclude<PortalName, "Company Careers">;
  status: "active" | "crawling" | "expiring" | "disconnected";
  statusDetail: string;
  authFilePath: string;
  lastSynced: string;
  rolesFoundToday: number;
  autoRefreshEnabled?: boolean;
  nextRefreshAt?: string;
  accountEmail: string;
}

export interface TranscriptEntry {
  id: string;
  speaker: "candidate" | "agent" | "system";
  text: string;
  timestamp: string;
  confidence?: string;
}

export interface BlueprintFile {
  path: string;
  folder: "root" | "mobile" | "backend";
  language: "markdown" | "json" | "yaml" | "python" | "typescript" | "html";
  summary: string;
  content: string;
}

export type ActiveTab = "voice" | "queue" | "applied" | "portals" | "blueprint";
