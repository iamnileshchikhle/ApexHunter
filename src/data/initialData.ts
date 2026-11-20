import type {
  CtcConfig,
  JobRole,
  PortalSession,
  TranscriptEntry,
} from "../types";

export const DEFAULT_CTC_CONFIG: CtcConfig = {
  currentCtcLpa: 12.5,
  baseExpectedLpa: 17.5,
  minFloorLpa: 16.0,
  maxCeilingLpa: 28.0,
  relocationBonusPct: 8,
  homeCity: "Pune",
  noticePeriodDays: 30,
  resumeFileName: "Resume_v4.2_Backend.pdf",
};

// Zero hardcoded/fake job listings — populated strictly from Live Google Search grounding or Direct URL imports.
export const INITIAL_ROLES: JobRole[] = [];

export const INITIAL_PORTALS: PortalSession[] = [
  {
    id: "portal-cutshort",
    portal: "Cutshort",
    status: "disconnected",
    statusDetail: "Run connect_portals.py on host",
    authFilePath: "backend/sessions/cutshort_auth.json",
    lastSynced: "Not connected",
    rolesFoundToday: 0,
    accountEmail: "chikhlenilesh@gmail.com",
  },
  {
    id: "portal-linkedin",
    portal: "LinkedIn",
    status: "disconnected",
    statusDetail: "Run connect_portals.py on host",
    authFilePath: "backend/sessions/linkedin_auth.json",
    lastSynced: "Not connected",
    rolesFoundToday: 0,
    accountEmail: "chikhlenilesh@gmail.com",
  },
  {
    id: "portal-naukri",
    portal: "Naukri",
    status: "disconnected",
    statusDetail: "Run connect_portals.py on host",
    authFilePath: "backend/sessions/naukri_auth.json",
    lastSynced: "Not connected",
    rolesFoundToday: 0,
    autoRefreshEnabled: true,
    nextRefreshAt: "Starts after local auth",
    accountEmail: "chikhlenilesh@gmail.com",
  },
  {
    id: "portal-indeed",
    portal: "Indeed",
    status: "disconnected",
    statusDetail: "Run connect_portals.py on host",
    authFilePath: "backend/sessions/indeed_auth.json",
    lastSynced: "Not connected",
    rolesFoundToday: 0,
    accountEmail: "chikhlenilesh@gmail.com",
  },
];

export const INITIAL_TRANSCRIPT: TranscriptEntry[] = [];
