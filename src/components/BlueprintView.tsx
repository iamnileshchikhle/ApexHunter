import React, { useState } from "react";
import JSZip from "jszip";
import {
  Copy,
  Check,
  Download,
  FolderTree,
  FileCode2,
  Smartphone,
  Server,
  Package,
} from "lucide-react";
import { BLUEPRINT_FILES, MONOREPO_TREE } from "../data/monorepoFiles";
import { ArchitectureFlowDiagram } from "./ArchitectureFlowDiagram";

export const BlueprintView: React.FC = () => {
  const [selectedPath, setSelectedPath] = useState<string>(
    BLUEPRINT_FILES[0].path
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  const selectedFile =
    BLUEPRINT_FILES.find((f) => f.path === selectedPath) ?? BLUEPRINT_FILES[0];

  const handleCopyFile = async () => {
    await navigator.clipboard.writeText(selectedFile.content);
    setCopiedPath(selectedFile.path);
    setTimeout(() => setCopiedPath(null), 1800);
  };

  const handleDownloadFile = () => {
    const blob = new Blob([selectedFile.content], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = selectedFile.path.split("/").pop() || "file.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    try {
      const zip = new JSZip();
      for (const file of BLUEPRINT_FILES) {
        zip.file(
          file.path,
          file.content
            .replace(/TalentPilot/g, "ApexHunter")
            .replace(/talentpilot/g, "apexhunter")
        );
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "apexhunter-expo-backend-monorepo.zip";
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsZipping(false);
    }
  };

  const rootFiles = BLUEPRINT_FILES.filter((f) => f.folder === "root");
  const mobileFiles = BLUEPRINT_FILES.filter((f) => f.folder === "mobile");
  const backendFiles = BLUEPRINT_FILES.filter((f) => f.folder === "backend");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            Expo Mobile &amp; Python Backend Blueprint
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Complete First-Step monorepo files: `eas.json`, `app.json`,
            `config.yaml`, Voice-to-LangGraph bridge, `ctc_calculator.py`,
            `connect_portals.py`, and Jinja2 daily email report
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={isZipping}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap self-start md:self-auto"
        >
          <Package className="w-4 h-4" />
          {isZipping ? "Packaging ZIP..." : "Download Full Monorepo (.zip)"}
        </button>
      </div>

      {/* Interactive End-to-End Flow Diagram */}
      <ArchitectureFlowDiagram
        onSelectBlueprintFile={(filePath) => {
          const match = BLUEPRINT_FILES.find((f) => f.path === filePath);
          if (match) {
            setSelectedPath(match.path);
          } else {
            setSelectedPath("README.md");
          }
        }}
      />

      {/* Direct Phone Install Quick Reference Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#0F141D] border border-white/8 p-4">
          <div className="text-xs font-semibold text-emerald-400">
            Android · Permanent &amp; ₹0
          </div>
          <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
            Build standalone `.apk` via EAS preview profile and tap to install
            directly.
          </p>
          <code className="mt-2 block text-[11px] font-mono text-cyan-300 bg-[#080B10] px-2.5 py-1.5 rounded-lg overflow-x-auto">
            eas build --platform android --profile preview
          </code>
        </div>

        <div className="rounded-xl bg-[#0F141D] border border-white/8 p-4">
          <div className="text-xs font-semibold text-cyan-300">
            iPhone · Free USB or EAS Cloud
          </div>
          <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
            Sideload free via Mac/Xcode (7-day refresh) or wireless QR via Apple
            Developer ($99/yr).
          </p>
          <code className="mt-2 block text-[11px] font-mono text-cyan-300 bg-[#080B10] px-2.5 py-1.5 rounded-lg overflow-x-auto">
            npx expo run:ios --device
          </code>
        </div>

        <div className="rounded-xl bg-[#0F141D] border border-white/8 p-4">
          <div className="text-xs font-semibold text-slate-100">
            Self-Hosted Backend + Tailscale
          </div>
          <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
            Authenticate all 4 portals once, then launch FastAPI + LangGraph on
            private Tailscale IP.
          </p>
          <code className="mt-2 block text-[11px] font-mono text-cyan-300 bg-[#080B10] px-2.5 py-1.5 rounded-lg overflow-x-auto">
            uvicorn voice_bridge:app --host 0.0.0.0 --port 8000
          </code>
        </div>
      </div>

      {/* Interactive File Explorer + Code Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left File Tree Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl bg-[#0F141D] border border-white/8 p-4 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 px-2 mb-2">
              <FolderTree className="w-3.5 h-3.5 text-cyan-300" />
              Monorepo Root
            </div>
            <div className="space-y-1">
              {rootFiles.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3 py-2.5 min-h-[40px] rounded-xl text-xs font-mono flex items-center gap-2 transition-colors cursor-pointer ${
                    selectedPath === file.path
                      ? "bg-[#1A2434] text-cyan-300 font-semibold"
                      : "text-slate-300 hover:bg-white/5"
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span className="truncate">{file.path}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 px-2 mb-2">
              <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
              mobile/ (Expo React Native)
            </div>
            <div className="space-y-1">
              {mobileFiles.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3 py-2.5 min-h-[40px] rounded-xl text-xs font-mono flex items-center gap-2 transition-colors cursor-pointer ${
                    selectedPath === file.path
                      ? "bg-[#1A2434] text-cyan-300 font-semibold"
                      : "text-slate-300 hover:bg-white/5"
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span className="truncate">
                    {file.path.replace("mobile/", "")}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 px-2 mb-2">
              <Server className="w-3.5 h-3.5 text-emerald-400" />
              backend/ (FastAPI · LangGraph · Playwright)
            </div>
            <div className="space-y-1">
              {backendFiles.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3 py-2.5 min-h-[40px] rounded-xl text-xs font-mono flex items-center gap-2 transition-colors cursor-pointer ${
                    selectedPath === file.path
                      ? "bg-[#1A2434] text-cyan-300 font-semibold"
                      : "text-slate-300 hover:bg-white/5"
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span className="truncate">
                    {file.path.replace("backend/", "")}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Code Viewer */}
        <section className="lg:col-span-8 rounded-2xl bg-[#0F141D] border border-white/8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/8 bg-[#0B1018]">
            <div className="min-w-0">
              <div className="text-sm font-mono font-semibold text-cyan-300 truncate">
                {selectedFile.path}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {selectedFile.summary}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyFile}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedPath === selectedFile.path ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadFile}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#161E2B] hover:bg-[#1E293B] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-cyan-300" />
                Save File
              </button>
            </div>
          </div>

          <div className="p-5 overflow-x-auto max-h-[580px] overflow-y-auto bg-[#070A0F]">
            <pre className="text-xs font-mono leading-relaxed text-slate-200 whitespace-pre">
              {selectedFile.content}
            </pre>
          </div>
        </section>
      </div>

      {/* Full Monorepo Tree Reference */}
      <section className="rounded-2xl bg-[#0F141D] border border-white/8 p-5">
        <h2 className="text-sm font-semibold text-slate-100">
          Complete Monorepo Structure
        </h2>
        <pre className="mt-3 p-4 rounded-xl bg-[#070A0F] border border-white/6 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
          {MONOREPO_TREE}
        </pre>
      </section>
    </div>
  );
};
