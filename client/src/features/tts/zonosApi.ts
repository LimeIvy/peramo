import { ttsText } from "./ttsLabels";
import { getSpeechLanguage, type SpeechLanguageCode } from "@/common/data/speechLanguages";
import { bytesToBase64 } from "@/common/lib/base64";

const SPEAKER_CFG_SCALE = 1.0;
const GENERATION_TEMPERATURE = 0.75;

export type ZonosSpeaker = {
  baseUrl: string;
  sessionId: string;
  speakerId: string;
};

async function requestZonos(
  baseUrl: string,
  path: string,
  sessionId: string,
  body: object | undefined,
  signal?: AbortSignal,
): Promise<Response> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      "X-TTS-Session-ID": sessionId,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  if (!response.ok) {
    throw new Error(
      `${ttsText().failed} ZONOS3 ${path} (HTTP ${response.status})`,
    );
  }

  return response;
}

async function registerZonosSpeaker(
  baseUrl: string,
  body: object,
  signal?: AbortSignal,
): Promise<ZonosSpeaker> {
  const sessionId = crypto.randomUUID();
  const response = await requestZonos(
    baseUrl,
    "/v2/speakers",
    sessionId,
    body,
    signal,
  );
  const speaker = (await response.json()) as { id?: unknown };

  if (typeof speaker.id !== "string" || !speaker.id) {
    throw new Error(ttsText().noSpeaker);
  }

  return { baseUrl, sessionId, speakerId: speaker.id };
}

export function registerZonosEmbedding(
  baseUrl: string,
  embeddingBase64: string,
  signal?: AbortSignal,
  label = "Peramo voice",
): Promise<ZonosSpeaker> {
  return registerZonosSpeaker(baseUrl, {
    label,
    speaker_embedding_base64: embeddingBase64,
    speaker_embedding_name: "voice.npy",
  }, signal);
}

export async function extractZonosEmbedding(
  baseUrl: string,
  name: string,
  wav: Uint8Array,
  signal?: AbortSignal,
): Promise<number[]> {
  const speaker = await registerZonosSpeaker(baseUrl, {
    label: name,
    speaker_audio_base64: bytesToBase64(wav),
    speaker_audio_name: "reference.wav",
  }, signal);
  const response = await requestZonos(
    baseUrl,
    `/v2/speakers/${encodeURIComponent(speaker.speakerId)}/embedding`,
    speaker.sessionId,
    undefined,
    signal,
  );
  const data = (await response.json()) as { id?: unknown; embedding?: unknown };
  if (data.id !== speaker.speakerId || !Array.isArray(data.embedding) || data.embedding.length !== 192 ||
      !data.embedding.every((value) => typeof value === "number" && Number.isFinite(value))) {
    throw new Error(ttsText().badSpeaker);
  }
  return data.embedding;
}

export async function generateZonosSpeech(
  speaker: ZonosSpeaker,
  text: string,
  language: SpeechLanguageCode,
  signal?: AbortSignal,
): Promise<Blob> {
  signal?.throwIfAborted();
  const trimmedText = text.trim();
  if (!trimmedText) throw new Error(ttsText().empty);
  const zonosLanguage = getSpeechLanguage(language).zonos;

  const response = await requestZonos(
    speaker.baseUrl,
    "/v2/generate",
    speaker.sessionId,
    {
      text: trimmedText,
      language: zonosLanguage,
      speaker_mode: "embedding",
      speaker_embedding_id: speaker.speakerId,
      speaker_cfg_scale: SPEAKER_CFG_SCALE,
      temperature: GENERATION_TEMPERATURE,
      laci: true,
      short_text: "off",
      stream: false,
      format: "wav",
    },
    signal,
  );
  const audio = await response.blob();
  if (audio.type !== "audio/wav" || audio.size <= 44) {
    throw new Error(ttsText().badWav);
  }
  return audio;
}
