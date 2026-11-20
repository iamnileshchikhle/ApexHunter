import { useCallback, useEffect, useRef, useState } from "react";

export type LiveConnectionState =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "error";

export interface LiveToolAction {
  name: string;
  args: Record<string, unknown>;
}

interface UseGeminiLiveOptions {
  contextPayload: Record<string, unknown>;
  onUserTranscript: (text: string) => void;
  onAgentTranscript: (text: string) => void;
  onToolAction: (action: LiveToolAction) => void;
}

function floatTo16BitPcmBase64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const buffer = new ArrayBuffer(sampleCount * 4);
  const floats = new Float32Array(buffer);
  for (let i = 0; i < sampleCount; i++) {
    floats[i] = view.getInt16(i * 2, true) / 32768;
  }
  return floats;
}

export function useGeminiLive({
  contextPayload,
  onUserTranscript,
  onAgentTranscript,
  onToolAction,
}: UseGeminiLiveOptions) {
  const [status, setStatus] = useState<LiveConnectionState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [levels, setLevels] = useState<number[]>(
    Array.from({ length: 20 }, () => 0.14)
  );

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const isMutedRef = useRef(false);
  const contextRef = useRef(contextPayload);

  const userTranscriptBufRef = useRef("");
  const agentTranscriptBufRef = useRef("");

  const callbacksRef = useRef({
    onUserTranscript,
    onAgentTranscript,
    onToolAction,
  });

  useEffect(() => {
    callbacksRef.current = {
      onUserTranscript,
      onAgentTranscript,
      onToolAction,
    };
  }, [onUserTranscript, onAgentTranscript, onToolAction]);

  useEffect(() => {
    contextRef.current = contextPayload;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "context_sync",
          context: contextPayload,
        })
      );
    }
  }, [contextPayload]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const clearPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
  }, []);

  const schedulePcmOutput = useCallback((base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    const samples = base64Pcm16ToFloat32(base64Audio);
    if (samples.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
    audioBuffer.copyToChannel(samples, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter(
        (s) => s !== source
      );
      if (activeSourcesRef.current.length === 0 && wsRef.current?.readyState === WebSocket.OPEN) {
        setStatus("listening");
      }
    };

    // Animate waveform bars from output RMS energy
    let sumSq = 0;
    for (let i = 0; i < samples.length; i += 8) {
      sumSq += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, samples.length / 8));
    setLevels((prev) =>
      prev.map((_, idx) => {
        const bell = Math.sin((idx / (prev.length - 1)) * Math.PI);
        const jitter = 0.72 + ((idx * 17) % 10) * 0.05;
        return Math.min(1, Math.max(0.14, rms * 3.8 * bell * jitter));
      })
    );
  }, []);

  const stopSession = useCallback(() => {
    clearPlaybackQueue();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus("idle");
    setLevels(Array.from({ length: 20 }, () => 0.14));
  }, [clearPlaybackQueue]);

  const startSession = useCallback(async () => {
    setErrorMessage(null);
    setStatus("connecting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      await inputCtx.resume();
      await outputCtx.resume();
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "context_sync",
            context: contextRef.current,
          })
        );

        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const channel = event.inputBuffer.getChannelData(0);

          if (!isMutedRef.current) {
            const b64 = floatTo16BitPcmBase64(channel);
            ws.send(JSON.stringify({ audio: b64 }));
          }

          // Update waveform bars from mic input when model isn't speaking
          if (activeSourcesRef.current.length === 0) {
            let sum = 0;
            for (let i = 0; i < channel.length; i += 16) {
              sum += channel[i] * channel[i];
            }
            const rms = isMutedRef.current
              ? 0
              : Math.sqrt(sum / Math.max(1, channel.length / 16));
            setLevels((prev) =>
              prev.map((_, idx) => {
                const bell = Math.sin((idx / (prev.length - 1)) * Math.PI);
                const wave = 0.75 + Math.sin(Date.now() / 160 + idx * 0.7) * 0.25;
                return Math.min(1, Math.max(0.14, rms * 5.2 * bell * wave));
              })
            );
          }
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            data?: string;
            text?: string;
            message?: string;
            name?: string;
            args?: Record<string, unknown>;
          };

          if (msg.type === "session_ready") {
            setStatus("listening");
          } else if (msg.type === "audio" && msg.data) {
            setStatus("speaking");
            schedulePcmOutput(msg.data);
          } else if (msg.type === "interrupted") {
            clearPlaybackQueue();
            setStatus("listening");
          } else if (msg.type === "input_transcript" && msg.text) {
            userTranscriptBufRef.current += msg.text;
          } else if (msg.type === "output_transcript" && msg.text) {
            if (userTranscriptBufRef.current.trim()) {
              callbacksRef.current.onUserTranscript(
                userTranscriptBufRef.current.trim()
              );
              userTranscriptBufRef.current = "";
            }
            agentTranscriptBufRef.current += msg.text;
          } else if (msg.type === "turn_complete") {
            if (userTranscriptBufRef.current.trim()) {
              callbacksRef.current.onUserTranscript(
                userTranscriptBufRef.current.trim()
              );
              userTranscriptBufRef.current = "";
            }
            if (agentTranscriptBufRef.current.trim()) {
              callbacksRef.current.onAgentTranscript(
                agentTranscriptBufRef.current.trim()
              );
              agentTranscriptBufRef.current = "";
            }
          } else if (msg.type === "tool_action" && msg.name) {
            callbacksRef.current.onToolAction({
              name: msg.name,
              args: msg.args ?? {},
            });
          } else if (msg.type === "error") {
            setErrorMessage(msg.message || "Voice session error");
            setStatus("error");
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onerror = () => {
        setErrorMessage("WebSocket connection failed. Check server connection.");
        setStatus("error");
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === "error" ? "error" : "idle"));
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Microphone access denied or unavailable.";
      setErrorMessage(msg);
      setStatus("error");
      stopSession();
    }
  }, [clearPlaybackQueue, schedulePcmOutput, stopSession]);

  const sendLiveTextPrompt = useCallback((text: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ text }));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, [stopSession]);

  return {
    status,
    errorMessage,
    isMuted,
    setIsMuted,
    levels,
    startSession,
    stopSession,
    sendLiveTextPrompt,
  };
}
