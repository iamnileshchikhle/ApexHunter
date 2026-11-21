import React, { useEffect, useRef, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Audio } from "expo-av";
import { useAgentStore } from "../store/useAgentStore";

export default function ApexHunterMobileHome() {
  const {
    tailscaleBaseUrl,
    setTailscaleBaseUrl,
    connectionStatus,
    connectionMessage,
    testConnection,
    approvalMode,
    setApprovalMode,
    queue,
    approveJob,
    skipJob,
    isVoiceActive,
    setVoiceActive,
  } = useAgentStore();

  const wsRef = useRef<WebSocket | null>(null);
  const [urlDraft, setUrlDraft] = useState(tailscaleBaseUrl);
  const [transcript, setTranscript] = useState(
    "Tap TALK and say 'Show me what is waiting in my queue'."
  );

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const activeJob = queue[0];

  const handleSaveAndTest = async () => {
    setTailscaleBaseUrl(urlDraft);
    await testConnection();
  };

  const toggleDuplexVoice = async () => {
    if (isVoiceActive) {
      wsRef.current?.close();
      wsRef.current = null;
      setVoiceActive(false);
      return;
    }

    const perm = await Audio.requestPermissionsAsync();
    if (!perm.granted) {
      setTranscript("Microphone permission is required for live voice.");
      return;
    }

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
    });

    const wsUrl = tailscaleBaseUrl.replace(/^http/, "ws") + "/ws/voice";
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setVoiceActive(true);
      setTranscript("Connected to ApexHunter Live Voice.");
    };
    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.error) setTranscript(payload.error);
        if (payload.transcript) setTranscript(payload.transcript);
      } catch {
        // Ignore non-JSON frames
      }
    };
    ws.onerror = () => {
      setTranscript("WebSocket connection failed. Check Tailscale URL above.");
      setVoiceActive(false);
    };
    ws.onclose = () => setVoiceActive(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.brand}>
            <Text style={styles.brandApex}>APEX</Text>
            <Text style={styles.brandHunter}>HUNTER</Text>
          </Text>
          <Text style={styles.subtitle}>AUTONOMOUS EXECUTION · DYNAMIC CTC</Text>
        </View>

        {/* In-App Tailscale Server Setup */}
        <View style={styles.card}>
          <Text style={styles.label}>PC BACKEND URL (TAILSCALE)</Text>
          <TextInput
            value={urlDraft}
            onChangeText={setUrlDraft}
            placeholder="http://100.x.y.z:8000"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <Pressable onPress={handleSaveAndTest} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Save & Test Connection</Text>
          </Pressable>
          <Text
            style={[
              styles.statusText,
              connectionStatus === "connected" && styles.statusOk,
              connectionStatus === "error" && styles.statusErr,
            ]}
          >
            {connectionMessage}
          </Text>
        </View>

        {/* Mode Switch */}
        <View style={styles.segment}>
          <Pressable
            onPress={() => setApprovalMode("voice_approval")}
            style={[
              styles.segmentBtn,
              approvalMode === "voice_approval" && styles.segmentActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                approvalMode === "voice_approval" && styles.segmentTextActive,
              ]}
            >
              Voice Approval
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setApprovalMode("auto_apply")}
            style={[
              styles.segmentBtn,
              approvalMode === "auto_apply" && styles.segmentActive,
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                approvalMode === "auto_apply" && styles.segmentTextActive,
              ]}
            >
              Full Auto-Apply
            </Text>
          </Pressable>
        </View>

        {/* Live Voice Control */}
        <View style={styles.voiceCard}>
          <Pressable
            onPress={toggleDuplexVoice}
            style={[styles.micBtn, isVoiceActive && styles.micBtnActive]}
          >
            <Text style={[styles.micText, isVoiceActive && styles.micTextActive]}>
              {isVoiceActive ? "STOP" : "TALK"}
            </Text>
          </Pressable>
          <Text style={styles.transcript}>{transcript}</Text>
        </View>

        {/* Active Queued Job */}
        {activeJob ? (
          <View style={styles.card}>
            <Text style={styles.jobCompany}>{activeJob.company}</Text>
            <Text style={styles.jobTitle}>{activeJob.title}</Text>
            <Text style={styles.jobMeta}>
              {activeJob.location} · {activeJob.workMode} · {activeJob.portal} ·{" "}
              {activeJob.matchScore}% Match
            </Text>
            <Text style={styles.ctcText}>
              Target CTC: ₹{activeJob.targetCtcLpa.toFixed(1)} LPA
            </Text>
            <Text style={styles.rationale}>{activeJob.ctcRationale}</Text>

            <View style={styles.row}>
              <Pressable
                onPress={() => approveJob(activeJob.id)}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Apply Now</Text>
              </Pressable>
              <Pressable
                onPress={() => skipJob(activeJob.id)}
                style={styles.skipBtn}
              >
                <Text style={styles.skipBtnText}>Skip</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.emptyTitle}>Approval Queue Empty</Text>
            <Text style={styles.emptyBody}>
              Connect your PC backend above and trigger a hunt to review real jobs here.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#080B10" },
  container: { padding: 18, gap: 16 },
  header: { marginBottom: 4 },
  brand: { fontSize: 22, fontWeight: "800", letterSpacing: 1 },
  brandApex: { color: "#F8FAFC" },
  brandHunter: { color: "#00F068" },
  subtitle: {
    marginTop: 4,
    fontSize: 10,
    letterSpacing: 1.6,
    color: "#7FEAB0",
  },
  card: {
    backgroundColor: "#0F141D",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#1E293B",
    gap: 10,
  },
  label: { fontSize: 11, fontWeight: "700", color: "#94A3B8", letterSpacing: 1 },
  input: {
    backgroundColor: "#080B10",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: "#F8FAFC",
    fontSize: 14,
  },
  secondaryBtn: {
    backgroundColor: "#162032",
    borderWidth: 1,
    borderColor: "#00F068",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  secondaryBtnText: { color: "#00F068", fontWeight: "700", fontSize: 13 },
  statusText: { fontSize: 12, color: "#94A3B8" },
  statusOk: { color: "#00F068" },
  statusErr: { color: "#F87171" },
  segment: {
    flexDirection: "row",
    backgroundColor: "#0F141D",
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  segmentActive: { backgroundColor: "#1B2638" },
  segmentText: { color: "#94A3B8", fontWeight: "600", fontSize: 13 },
  segmentTextActive: { color: "#22D3EE" },
  voiceCard: {
    backgroundColor: "#0F141D",
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    gap: 14,
  },
  micBtn: {
    width: 84,
    height: 84,
    borderRadius: 22,
    backgroundColor: "rgba(0, 240, 104, 0.14)",
    borderWidth: 1.5,
    borderColor: "#00F068",
    alignItems: "center",
    justifyContent: "center",
  },
  micBtnActive: { backgroundColor: "#00F068" },
  micText: { color: "#00F068", fontWeight: "800", fontSize: 15 },
  micTextActive: { color: "#050A07" },
  transcript: { color: "#CBD5E1", textAlign: "center", fontSize: 13, lineHeight: 20 },
  jobCompany: { color: "#F8FAFC", fontSize: 18, fontWeight: "700" },
  jobTitle: { color: "#E2E8F0", fontSize: 14 },
  jobMeta: { color: "#94A3B8", fontSize: 12 },
  ctcText: { color: "#22D3EE", fontSize: 16, fontWeight: "800", marginTop: 4 },
  rationale: { color: "#94A3B8", fontSize: 12, lineHeight: 18 },
  row: { flexDirection: "row", gap: 10, marginTop: 6 },
  primaryBtn: {
    flex: 1,
    backgroundColor: "#00F068",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: { color: "#050A07", fontWeight: "800", fontSize: 14 },
  skipBtn: {
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  skipBtnText: { color: "#CBD5E1", fontWeight: "600", fontSize: 14 },
  emptyTitle: { color: "#F8FAFC", fontSize: 15, fontWeight: "700" },
  emptyBody: { color: "#94A3B8", fontSize: 13, lineHeight: 19 },
});
