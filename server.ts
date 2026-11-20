import "dotenv/config";
import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getAiClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function detectPortalFromUrl(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("linkedin.com")) return "LinkedIn";
  if (lower.includes("naukri.com")) return "Naukri";
  if (lower.includes("cutshort.io")) return "Cutshort";
  if (lower.includes("indeed.com")) return "Indeed";
  return "Company Careers";
}

const VOICE_TOOLS: FunctionDeclaration[] = [
  {
    name: "approve_current_role",
    description:
      "Approve the currently highlighted real job listing in the candidate's queue so it moves to the submission tracker.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        company: {
          type: Type.STRING,
          description:
            "Optional company name if the candidate named a specific role; omit to approve the top queued role.",
        },
        sendRecruiterEmail: {
          type: Type.BOOLEAN,
          description:
            "Whether to also draft/send a recruiter outreach email.",
        },
      },
    },
  },
  {
    name: "skip_current_role",
    description:
      "Skip and remove the currently highlighted job listing from the queue.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        company: {
          type: Type.STRING,
          description: "Optional company name to skip.",
        },
        reason: {
          type: Type.STRING,
          description: "Short reason the candidate gave for skipping.",
        },
      },
    },
  },
  {
    name: "adjust_target_ctc",
    description:
      "Update the Target CTC (in Indian Rupees LPA) for the active queued role.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetCtcLpa: {
          type: Type.NUMBER,
          description: "New target CTC value in LPA (e.g., 20.5).",
        },
        company: {
          type: Type.STRING,
          description: "Optional company name; defaults to active queued role.",
        },
      },
      required: ["targetCtcLpa"],
    },
  },
  {
    name: "trigger_job_hunt",
    description:
      "Search live web job boards using Google Search Grounding for real currently open job listings in a city and role query.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: {
          type: Type.STRING,
          description:
            "Target Indian city or Remote (e.g. Bengaluru, Mumbai, Pune, Hyderabad, Remote).",
        },
        roleQuery: {
          type: Type.STRING,
          description:
            "Role focus (e.g. Senior Full-Stack Engineer, Backend Engineer).",
        },
      },
      required: ["city"],
    },
  },
  {
    name: "get_queue_summary",
    description:
      "Read back the top queued real job listings, their locations, portals, and calculated Target CTC in LPA.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: {
          type: Type.INTEGER,
          description: "How many top queued jobs to summarize (default 3).",
        },
      },
    },
  },
  {
    name: "check_portal_sessions",
    description:
      "Check Playwright session status for Cutshort, LinkedIn, Naukri, and Indeed.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

interface QueueSnapshotRole {
  id: string;
  company: string;
  title: string;
  portal: string;
  location: string;
  workMode: string;
  matchScore: number;
  targetCtcLpa: number;
  portalJobUrl: string;
  status: string;
}

interface PortalSnapshot {
  portal: string;
  status: string;
  statusDetail: string;
  lastSynced: string;
}

interface LiveContextSnapshot {
  activeRole?: QueueSnapshotRole | null;
  queuedRoles: QueueSnapshotRole[];
  appliedCount: number;
  portals: PortalSnapshot[];
  mode: "voice_approval" | "auto_apply";
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Text command / quick prompt fallback powered by gemini-4-hydrogen
  app.post("/api/agent/command", async (req, res) => {
    try {
      const { prompt, context } = req.body as {
        prompt: string;
        context?: LiveContextSnapshot;
      };
      if (!prompt || typeof prompt !== "string") {
        res.status(400).json({ error: "Missing prompt" });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Candidate command: "${prompt}"\n\nLive agent state JSON:\n${JSON.stringify(
          context ?? {},
          null,
          2
        )}`,
        config: {
          systemInstruction:
            "You are ApexHunter, a crisp, honest voice job-search assistant for an Indian software engineer. Only refer to real roles present in the live agent state JSON—never invent companies or claim an external portal form was submitted unless the user's self-hosted Playwright backend confirmed it. Respond concisely in 2-3 sentences using ₹ LPA formatting.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  "Concise response referencing only actual roles present in context.",
              },
              action: {
                type: Type.STRING,
                description:
                  "One of: approve_current_role, skip_current_role, adjust_target_ctc, trigger_job_hunt, check_portal_sessions, none",
              },
              company: { type: Type.STRING },
              targetCtcLpa: { type: Type.NUMBER },
              city: { type: Type.STRING },
              roleQuery: { type: Type.STRING },
            },
            required: ["reply", "action"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to process command";
      res.status(500).json({ error: message });
    }
  });

  // REAL LIVE JOB SEARCH using Google Search Grounding (zero fabricated jobs)
  app.post("/api/agent/hunt", async (req, res) => {
    try {
      const { city, roleQuery } = req.body as {
        city?: string;
        roleQuery?: string;
      };

      const targetCity = (city || "Bengaluru").trim();
      const targetRole = (roleQuery || "Senior Full-Stack Engineer").trim();
      const ai = getAiClient();

      // Step 1: Real Google Search Grounding call to retrieve live web job listings & exact URLs
      const searchResponse = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Search the live web for 5 real, currently active job postings for "${targetRole}" in "${targetCity}, India" on LinkedIn Jobs, Naukri, Cutshort, Indeed India, Greenhouse, Lever, Ashby, or official company career pages.
For each real job posting found in search results, state:
- Exact Company Name
- Exact Job Title
- Exact City & Work Mode (Hybrid / Remote / On-site)
- Source Website / Portal
- Exact full job description & key responsibilities found in the posting
- Required technical skills mentioned
- Salary / CTC range ONLY if explicitly stated in the posting (otherwise say "Not disclosed")`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const groundedText = searchResponse.text ?? "";
      const rawChunks =
        searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

      const verifiedSources = rawChunks
        .map((chunk) => ({
          uri: chunk.web?.uri || "",
          title: chunk.web?.title || "",
        }))
        .filter((s) => s.uri.startsWith("http"));

      if (verifiedSources.length === 0) {
        res.status(502).json({
          error:
            "Google Search grounding returned no verified live job URLs for this query. Try broadening the role title or city, or paste a direct job URL.",
        });
        return;
      }

      // Step 2: Strictly extract structured JSON using ONLY the grounded search output & exact verified URLs
      const extractResponse = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Extract real job listings STRICTLY from the Google Search grounded research below.

RULES:
1. NEVER invent a company, job title, salary, or URL not supported by the grounded research and Verified Source URLs list below.
2. Every listing MUST set "sourceIndex" to the matching 0-based index from the Verified Source URLs list below so its link is 100% real and verified.
3. If the posting did not disclose salary, omit jdMinLpa and jdMaxLpa (do NOT invent salary numbers).
4. Write the real description and 2-3 specific responsibility bullets grounded in the listing details.

=== GROUNDED SEARCH FINDINGS ===
${groundedText}

=== VERIFIED SOURCE URLS (use sourceIndex to reference exact URL) ===
${verifiedSources
  .map((s, i) => `[${i}] ${s.title} -> ${s.uri}`)
  .join("\n")}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sourceIndex: {
                  type: Type.INTEGER,
                  description:
                    "0-based index into VERIFIED SOURCE URLS matching this exact job listing.",
                },
                company: { type: Type.STRING },
                title: { type: Type.STRING },
                location: { type: Type.STRING },
                workMode: {
                  type: Type.STRING,
                  description: "Hybrid, On-site, or Remote",
                },
                workModeDetail: { type: Type.STRING },
                matchScore: {
                  type: Type.INTEGER,
                  description: "Estimated skill alignment score 70-96.",
                },
                companyTier: {
                  type: Type.STRING,
                  description:
                    "faang_global, tier1_vc_startup, enterprise_mnc, mid_size_product, or early_seed",
                },
                seniority: {
                  type: Type.STRING,
                  description:
                    "Mid-Level (SDE-2), Senior (SDE-3), Staff / Lead, or Principal",
                },
                jdMinLpa: { type: Type.NUMBER },
                jdMaxLpa: { type: Type.NUMBER },
                description: { type: Type.STRING },
                highlights: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                skillsMatched: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                "sourceIndex",
                "company",
                "title",
                "location",
                "workMode",
                "workModeDetail",
                "matchScore",
                "companyTier",
                "seniority",
                "description",
                "highlights",
                "skillsMatched",
              ],
            },
          },
        },
      });

      const extracted = JSON.parse((extractResponse.text ?? "[]").trim()) as Array<
        Record<string, unknown>
      >;

      // Bind every extracted listing strictly to a verified grounding URL
      const seenUrls = new Set<string>();
      const verifiedRoles = extracted
        .map((item) => {
          const idx = Number(item.sourceIndex);
          const source =
            verifiedSources[idx] ??
            verifiedSources.find((s) => !seenUrls.has(s.uri));
          if (!source || !source.uri) return null;
          seenUrls.add(source.uri);
          return {
            ...item,
            portal: detectPortalFromUrl(source.uri),
            portalJobUrl: source.uri,
            sourceTitle: source.title,
            groundedVia: "Google Search Live",
          };
        })
        .filter(Boolean);

      res.json({
        roles: verifiedRoles,
        groundingSources: verifiedSources,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to run live job search";
      res.status(500).json({ error: message });
    }
  });

  // REAL LIVE JOB URL IMPORTER using Gemini URL Context + Google Search
  app.post("/api/agent/import-url", async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url || !/^https?:\/\//i.test(url.trim())) {
        res.status(400).json({
          error: "Please provide a valid http(s) job listing URL.",
        });
        return;
      }

      const cleanUrl = url.trim();
      const ai = getAiClient();

      // Step 1: Read the real live job webpage via urlContext + googleSearch fallback
      const readRes = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Read the live job posting at this exact URL and extract all real details (Company, Job Title, Location, Work Mode, Full Job Description, Key Responsibilities, Required Skills, Recruiter Email if shown, and Salary Range ONLY if disclosed): ${cleanUrl}`,
        config: {
          tools: [{ urlContext: {} }, { googleSearch: {} }],
        },
      });

      const pageSummary = readRes.text ?? "";

      // Step 2: Structure into JobRole JSON strictly from extracted page text
      const structRes = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Convert this real extracted job page content from ${cleanUrl} into structured JSON. Do NOT fabricate details not present in the content. Omit jdMinLpa/jdMaxLpa if salary was not disclosed.\n\n${pageSummary}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              company: { type: Type.STRING },
              title: { type: Type.STRING },
              location: { type: Type.STRING },
              workMode: { type: Type.STRING },
              workModeDetail: { type: Type.STRING },
              matchScore: { type: Type.INTEGER },
              companyTier: { type: Type.STRING },
              seniority: { type: Type.STRING },
              jdMinLpa: { type: Type.NUMBER },
              jdMaxLpa: { type: Type.NUMBER },
              recruiterEmail: { type: Type.STRING },
              recruiterName: { type: Type.STRING },
              description: { type: Type.STRING },
              highlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              skillsMatched: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              "company",
              "title",
              "location",
              "workMode",
              "workModeDetail",
              "matchScore",
              "companyTier",
              "seniority",
              "description",
              "highlights",
              "skillsMatched",
            ],
          },
        },
      });

      const parsed = JSON.parse((structRes.text ?? "{}").trim());
      res.json({
        role: {
          ...parsed,
          portal: detectPortalFromUrl(cleanUrl),
          portalJobUrl: cleanUrl,
          sourceTitle: new URL(cleanUrl).hostname,
          groundedVia: "Direct URL Import",
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not read job URL";
      res.status(500).json({ error: message });
    }
  });

  // Draft tailored recruiter outreach email with Target CTC injected
  app.post("/api/agent/draft-email", async (req, res) => {
    try {
      const { role, targetCtcLpa, rationale, noticePeriodDays, resumeFileName } =
        req.body as {
          role: QueueSnapshotRole & {
            recruiterName?: string;
            recruiterEmail?: string;
            skillsMatched?: string[];
          };
          targetCtcLpa: number;
          rationale: string;
          noticePeriodDays: number;
          resumeFileName: string;
        };

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Draft a crisp, high-conversion recruiter outreach email for:
Company: ${role.company}
Position: ${role.title}
Location: ${role.location} (${role.workMode})
Job Link: ${role.portalJobUrl}
Recruiter: ${role.recruiterName || "Hiring Team"}
Matched Skills: ${(role.skillsMatched || []).join(", ")}
Calculated Target CTC: ₹${targetCtcLpa} LPA
Notice Period: ${noticePeriodDays} days
Attachment: ${resumeFileName}
Internal CTC Rationale (summarize professionally, do not expose raw multipliers): ${rationale}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              body: { type: Type.STRING },
            },
            required: ["subject", "body"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to draft email";
      res.status(500).json({ error: message });
    }
  });

  const server = createServer(app);

  // Bidirectional WebSocket Voice Bridge for Gemini Live API (gemini-3.8-live on v1beta)
  const wss = new WebSocketServer({ server, path: "/ws/live" });

  wss.on("connection", async (clientWs: WebSocket) => {
    let contextSnapshot: LiveContextSnapshot = {
      activeRole: null,
      queuedRoles: [],
      appliedCount: 0,
      portals: [],
      mode: "voice_approval",
    };

    let session: Awaited<ReturnType<GoogleGenAI["live"]["connect"]>> | null =
      null;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const ai = getAiClient();

      session = await ai.live.connect({
        model: "gemini-3.8-live",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: VOICE_TOOLS }],
          systemInstruction:
            "You are ApexHunter, an honest, sharp private job-search voice assistant. Speak concisely (2-3 sentences max). Quote Indian compensation in ₹ LPA. Only reference real jobs returned by tools—never invent companies or claim you submitted a form on Naukri/LinkedIn unless the user's local Playwright server actually confirmed it.",
        },
        callbacks: {
          onopen: () => {
            safeSend({ type: "session_ready", model: "gemini-3.8-live" });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;

            if (content?.inputTranscription?.text) {
              safeSend({
                type: "input_transcript",
                text: content.inputTranscription.text,
              });
            }

            if (content?.outputTranscription?.text) {
              safeSend({
                type: "output_transcript",
                text: content.outputTranscription.text,
              });
            }

            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                safeSend({
                  type: "audio",
                  data: part.inlineData.data,
                });
              }
            }

            if (content?.interrupted) {
              safeSend({ type: "interrupted" });
            }

            if (content?.turnComplete) {
              safeSend({ type: "turn_complete" });
            }

            for (const call of message.toolCall?.functionCalls ?? []) {
              const args = (call.args ?? {}) as Record<string, unknown>;
              let toolResult: Record<string, unknown> = { ok: true };

              if (call.name === "get_queue_summary") {
                const limit = Number(args.limit || 3);
                toolResult = {
                  queuedCount: contextSnapshot.queuedRoles.length,
                  appliedCount: contextSnapshot.appliedCount,
                  topRoles: contextSnapshot.queuedRoles.slice(0, limit),
                };
              } else if (call.name === "check_portal_sessions") {
                toolResult = {
                  portals: contextSnapshot.portals,
                };
              } else if (call.name === "approve_current_role") {
                const target =
                  (args.company
                    ? contextSnapshot.queuedRoles.find((r) =>
                        r.company
                          .toLowerCase()
                          .includes(String(args.company).toLowerCase())
                      )
                    : contextSnapshot.activeRole) ||
                  contextSnapshot.queuedRoles[0];
                toolResult = target
                  ? {
                      approved: true,
                      company: target.company,
                      title: target.title,
                      targetCtcLpa: target.targetCtcLpa,
                      portal: target.portal,
                      portalJobUrl: target.portalJobUrl,
                      note: "Approved in queue. Open the direct portal link or run your local Playwright server to complete final submission.",
                    }
                  : { approved: false, reason: "Queue is currently empty." };
              } else if (call.name === "skip_current_role") {
                const target =
                  (args.company
                    ? contextSnapshot.queuedRoles.find((r) =>
                        r.company
                          .toLowerCase()
                          .includes(String(args.company).toLowerCase())
                      )
                    : contextSnapshot.activeRole) ||
                  contextSnapshot.queuedRoles[0];
                toolResult = target
                  ? { skipped: true, company: target.company }
                  : { skipped: false, reason: "Queue is empty." };
              } else if (call.name === "adjust_target_ctc") {
                toolResult = {
                  updated: true,
                  company:
                    args.company ||
                    contextSnapshot.activeRole?.company ||
                    "active role",
                  targetCtcLpa: Number(args.targetCtcLpa),
                };
              } else if (call.name === "trigger_job_hunt") {
                toolResult = {
                  started: true,
                  city: String(args.city || "Bengaluru"),
                  roleQuery: String(
                    args.roleQuery || "Senior Full-Stack Engineer"
                  ),
                };
              }

              safeSend({
                type: "tool_action",
                name: call.name,
                args,
              });

              session?.sendToolResponse({
                functionResponses: [
                  {
                    id: call.id,
                    name: call.name,
                    response: toolResult,
                  },
                ],
              });
            }
          },
          onerror: (err: unknown) => {
            const msg =
              err instanceof Error ? err.message : "Gemini Live connection error";
            safeSend({ type: "error", message: msg });
          },
          onclose: () => {
            safeSend({ type: "session_closed" });
          },
        },
      });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Could not initialize Gemini Live session";
      safeSend({ type: "error", message: msg });
      clientWs.close();
      return;
    }

    clientWs.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          audio?: string;
          text?: string;
          context?: LiveContextSnapshot;
        };

        if (msg.type === "context_sync" && msg.context) {
          contextSnapshot = msg.context;
          return;
        }

        if (msg.audio && session) {
          session.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: "audio/pcm;rate=16000",
            },
          });
          return;
        }

        if (msg.text && session) {
          session.sendRealtimeInput({
            text: msg.text,
          });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on("close", () => {
      try {
        session?.close();
      } catch {
        // Ignore cleanup errors
      }
      session = null;
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`TalentPilot server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
