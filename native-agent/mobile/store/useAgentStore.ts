import { create } from "zustand";

export interface QueuedJob {
  id: string;
  company: string;
  title: string;
  portal: "Cutshort" | "LinkedIn" | "Naukri" | "Indeed" | "Company Careers";
  location: string;
  workMode: string;
  matchScore: number;
  targetCtcLpa: number;
  ctcRationale: string;
  method: "Playwright Auto-Fill" | "Direct Recruiter Email";
}

interface AgentState {
  tailscaleBaseUrl: string;
  approvalMode: "voice_approval" | "auto_apply";
  queue: QueuedJob[];
  isVoiceActive: boolean;
  connectionStatus: "idle" | "connected" | "error";
  connectionMessage: string;
  setTailscaleBaseUrl: (url: string) => void;
  setApprovalMode: (mode: "voice_approval" | "auto_apply") => void;
  setVoiceActive: (active: boolean) => void;
  testConnection: () => Promise<boolean>;
  fetchQueue: () => Promise<void>;
  approveJob: (jobId: string, overrideCtcLpa?: number) => Promise<void>;
  skipJob: (jobId: string) => Promise<void>;
}

const DEFAULT_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://100.64.0.1:8000";

export const useAgentStore = create<AgentState>((set, get) => ({
  tailscaleBaseUrl: DEFAULT_URL,
  approvalMode: "voice_approval",
  queue: [],
  isVoiceActive: false,
  connectionStatus: "idle",
  connectionMessage: "Enter your PC Tailscale URL and tap Test Connection.",

  setTailscaleBaseUrl: (url) =>
    set({ tailscaleBaseUrl: url.trim().replace(/\/$/, "") }),
  setApprovalMode: (approvalMode) => set({ approvalMode }),
  setVoiceActive: (isVoiceActive) => set({ isVoiceActive }),

  testConnection: async () => {
    const baseUrl = get().tailscaleBaseUrl;
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      set({
        connectionStatus: "connected",
        connectionMessage: `Connected to ${data.service || "ApexHunter Backend"}`,
      });
      await get().fetchQueue();
      return true;
    } catch (err) {
      set({
        connectionStatus: "error",
        connectionMessage:
          err instanceof Error
            ? `Cannot reach ${baseUrl}: ${err.message}`
            : `Cannot reach ${baseUrl}`,
      });
      return false;
    }
  },

  fetchQueue: async () => {
    const res = await fetch(`${get().tailscaleBaseUrl}/api/queue`);
    if (res.ok) {
      const data = await res.json();
      set({ queue: data.jobs ?? [] });
    }
  },

  approveJob: async (jobId, overrideCtcLpa) => {
    await fetch(`${get().tailscaleBaseUrl}/api/queue/${jobId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ override_ctc_lpa: overrideCtcLpa }),
    });
    set((s) => ({ queue: s.queue.filter((j) => j.id !== jobId) }));
  },

  skipJob: async (jobId) => {
    await fetch(`${get().tailscaleBaseUrl}/api/queue/${jobId}/skip`, {
      method: "POST",
    });
    set((s) => ({ queue: s.queue.filter((j) => j.id !== jobId) }));
  },
}));
