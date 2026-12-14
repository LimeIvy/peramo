import { ttsText } from "./ttsLabels";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { generateZonosSpeech, type ZonosSpeaker } from "./zonosApi";

const apiUrl = (
  import.meta.env.VITE_TTS_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export async function generateSpeech(text: string, signal?: AbortSignal): Promise<Blob> {
  const trimmedText = text.trim();
  if (!trimmedText) throw new Error(ttsText().empty);

  const response = await fetch(`${apiUrl}/api/v1/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: trimmedText }),
    signal,
  });

  if (!response.ok) {
    const messages: Record<number, string> = {
      422: ttsText().invalid,
      502: ttsText().failed,
      503: ttsText().unavailable,
      504: ttsText().timeout,
    };
    throw new Error(messages[response.status] ?? `${ttsText().failed} (HTTP ${response.status})`);
  }
  return response.blob();
}

export type SpeechRequest = { text: string } & (
  | { provider: "cosyvoice"; language?: SpeechLanguageCode }
  | { provider: "zonos3"; language: SpeechLanguageCode; speaker: ZonosSpeaker }
);

export function requestSpeech(request: SpeechRequest, signal?: AbortSignal): Promise<Blob> {
  if (request.provider === "zonos3") {
    return generateZonosSpeech(request.speaker, request.text, request.language, signal);
  }
  return generateSpeech(request.text, signal);
}

export function getSpeechCacheKey(request: SpeechRequest): string {
  const speaker = request.provider === "zonos3"
    ? [request.speaker.baseUrl, request.speaker.sessionId, request.speaker.speakerId]
    : null;
  return JSON.stringify([request.provider, speaker, request.language, request.text.trim()]);
}
