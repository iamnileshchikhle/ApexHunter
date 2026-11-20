import React, { useState } from "react";
import {
  RefreshCw,
  ShieldCheck,
  Wifi,
  Bell,
  Terminal,
  Check,
} from "lucide-react";
import type { PortalSession } from "../types";

interface PortalsViewProps {
  portals: PortalSession[];
  onRefreshPortal: (portalId: string) => void;
  onToggleNaukriAutoRefresh: (portalId: string) => void;
}

export const PortalsView: React.FC<PortalsViewProps> = ({
  portals,
  onRefreshPortal,
  onToggleNaukriAutoRefresh,
}) => {
  const [tailscaleHost, setTailscaleHost] = useState("http://100.84.22.15:8000");
  const [pingResult, setPingResult] = useState<string | null>(null);
  const [notifyHighMatch, setNotifyHighMatch] = useState(true);
  const [notifyApprovalNeeded, setNotifyApprovalNeeded] = useState(true);
  const [notifySessionExpiry, setNotifySessionExpiry] = useState(true);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handleTestTailscale = () => {
    const isValid = /^https?:\/\/(100\.\d+\.\d+\.\d+|localhost|127\.0\.0\.1|[\w.-]+)(:\d+)?$/i.test(
      tailscaleHost.trim()
    );
    if (!isValid) {
      setPingResult(
        "Enter a valid Tailscale 100.x.y.z IP or MagicDNS host with port (e.g. http://100.84.22.15:8000)."
      );
      return;
    }
    setPingResult(
      `Validated Tailscale private endpoint format (${tailscaleHost.trim()}). Mobile app will route REST + 16kHz PCM WebSocket over encrypted WireGuard tunnel.`
    );
  };

  const handleCopyAuthCmd = async () => {
    await navigator.clipboard.writeText("python backend/connect_portals.py --all");
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            Portal Sessions &amp; Private Network
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Playwright persistent browser contexts (`launch_persistent_context`)
            and Tailscale WireGuard bridge for iPhone &amp; Android
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyAuthCmd}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#151C28] hover:bg-[#1C2536] border border-white/10 text-xs font-mono text-cyan-300 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          {copiedCmd ? (
            <>
              <Check className="w-4 h-4 text-emerald-400" />
              Copied CLI Command
            </>
          ) : (
            <>
              <Terminal className="w-4 h-4" />
              python connect_portals.py --all
            </>
          )}
        </button>
      </div>

      {/* 4 Connected Portals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {portals.map((p) => {
          const isHealthy = p.status === "active" || p.status === "crawling";
          return (
            <article
              key={p.id}
              className="rounded-2xl bg-[#0F141D] border border-white/8 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isHealthy
                            ? "bg-emerald-400"
                            : p.status === "expiring"
                            ? "bg-amber-400"
                            : "bg-rose-400"
                        }`}
                      />
                      <h2 className="text-base font-bold text-slate-100">
                        {p.portal}
                      </h2>
                      <span className="text-xs text-slate-400">
                        · {p.statusDetail}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-mono text-slate-400">
                      {p.authFilePath}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-base font-bold font-mono tabular-nums text-slate-100">
                      {p.rolesFoundToday}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Roles today
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>Account: {p.accountEmail}</span>
                  <span className="font-mono">Synced {p.lastSynced}</span>
                </div>

                {p.portal === "Naukri" && (
                  <div className="mt-3 pt-3 border-t border-white/6 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-slate-200">
                        Scheduled Profile Refresh
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Cron 9:00 AM &amp; 2:00 PM IST · boosts recruiter rank
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleNaukriAutoRefresh(p.id)}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        p.autoRefreshEnabled
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/30"
                          : "bg-[#161E2B] text-slate-400 border border-white/10"
                      }`}
                    >
                      {p.autoRefreshEnabled ? "Enabled" : "Paused"}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  2FA / OTP Cookies Saved
                </span>
                <button
                  type="button"
                  onClick={() => onRefreshPortal(p.id)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-cyan-300" />
                  Verify Session
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Tailscale Mesh + Expo Push Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Tailscale Private Bridge */}
        <section className="rounded-2xl bg-[#0F141D] border border-white/8 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-4 h-4 text-cyan-300" />
            <h3 className="text-sm font-semibold text-slate-100">
              Tailscale Mobile-to-Server Bridge
            </h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Install Tailscale (free) on your PC/server and iPhone/Android. Your
            Expo app talks directly to FastAPI over encrypted 100.x.y.z IP on
            Wi-Fi or 5G with zero public firewall ports.
          </p>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={tailscaleHost}
              onChange={(e) => setTailscaleHost(e.target.value)}
              className="flex-1 h-11 rounded-xl bg-[#151C28] border border-white/10 px-3.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={handleTestTailscale}
              className="min-h-[44px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              Validate Endpoint
            </button>
          </div>

          {pingResult && (
            <p className="text-xs text-emerald-300 leading-relaxed">
              {pingResult}
            </p>
          )}
        </section>

        {/* Expo Push Notifications */}
        <section className="rounded-2xl bg-[#0F141D] border border-white/8 p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-cyan-300" />
            <h3 className="text-sm font-semibold text-slate-100">
              Mobile Push Alerts (expo-notifications)
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Configure instant iPhone &amp; Android push alerts dispatched by
            your Python backend.
          </p>

          <div className="space-y-2 pt-1">
            {[
              {
                label: "High-match roles found (≥ 85% vector match)",
                checked: notifyHighMatch,
                toggle: () => setNotifyHighMatch((v) => !v),
              },
              {
                label: "1-Tap approval required before Playwright submit",
                checked: notifyApprovalNeeded,
                toggle: () => setNotifyApprovalNeeded((v) => !v),
              },
              {
                label: "Portal session cookie expired (Naukri / LinkedIn)",
                checked: notifySessionExpiry,
                toggle: () => setNotifySessionExpiry((v) => !v),
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center justify-between gap-3 py-2 border-b border-white/6 last:border-b-0 cursor-pointer"
              >
                <span className="text-xs text-slate-200">{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={item.toggle}
                  className="w-4 h-4 rounded accent-cyan-400 shrink-0"
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
