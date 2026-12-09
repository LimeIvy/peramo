import { invoke } from "@tauri-apps/api/core";

export type VoiceTake = {
  samples: Float32Array;
  sampleRate: number;
};

type VoiceReadResult = {
  transcript: string;
  responseTimeMs: number;
  samples: number[];
  sampleRate: number;
};

type VoiceCaptureStatus = {
  level: number;
  speechStarted: boolean;
  expired: boolean;
};

export const startVoiceCapture = (captureId: string, deviceId: string, modelId?: string) =>
  invoke<void>("start_voice_capture", { captureId, deviceId, modelId });

export const markVoicePrompt = (captureId: string) =>
  invoke<void>("mark_voice_prompt", { captureId });

export const getVoiceCaptureStatus = (captureId: string) =>
  invoke<VoiceCaptureStatus>("get_voice_capture_status", { captureId });

export const finishVoiceCapture = (captureId: string) =>
  invoke<VoiceReadResult | null>("finish_voice_capture", { captureId });

export const cancelVoiceCapture = (captureId: string) =>
  invoke<void>("cancel_voice_capture", { captureId });
