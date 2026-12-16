import { invoke } from "@tauri-apps/api/core";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";

export type VoiceTake = {
  samples: Float32Array;
  sampleRate: number;
};

type VoiceReadResult = {
  transcript: string;
  samples: number[];
  sampleRate: number;
};

type VoiceCaptureStatus = {
  level: number;
  elapsedSeconds: number;
  expired: boolean;
};

type VoiceTranscriptPreview = {
  frameCount: number;
  transcript: string | null;
};

export const startVoiceCapture = (captureId: string, deviceId: string, modelId?: string, language?: SpeechLanguageCode) =>
  invoke<void>("start_voice_capture", { captureId, deviceId, modelId, language });

export const getVoiceCaptureStatus = (captureId: string) =>
  invoke<VoiceCaptureStatus>("get_voice_capture_status", { captureId });

export const previewVoiceCapture = (captureId: string, afterFrameCount: number) =>
  invoke<VoiceTranscriptPreview | null>("preview_voice_capture", { captureId, afterFrameCount });

export const finishVoiceCapture = (captureId: string) =>
  invoke<VoiceReadResult | null>("finish_voice_capture", { captureId });

export const cancelVoiceCapture = (captureId: string) =>
  invoke<void>("cancel_voice_capture", { captureId });
