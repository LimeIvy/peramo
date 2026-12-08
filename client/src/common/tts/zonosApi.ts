import type { SpeechLanguageCode } from "@/common/data/speechLanguages";

const SPEAKER_CFG_SCALE = 1.5;

const zonosLanguageCodes: Record<SpeechLanguageCode, string> = {
  "ja-JP": "ja",
  "en-US": "en_us",
  "ko-KR": "ko",
  "zh-CN": "cmn",
  "de-DE": "de",
  "es-ES": "es",
  "fr-FR": "fr_fr",
  "it-IT": "it",
  "ru-RU": "ru",
};

export type ZonosSpeaker = {
  baseUrl: string;
  sessionId: string;
  speakerId: string;
};

async function postZonos(
  baseUrl: string,
  path: "/v2/speakers" | "/v2/generate",
  sessionId: string,
  body: object,
  signal?: AbortSignal,
): Promise<Response> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-TTS-Session-ID": sessionId,
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    throw new Error(
      `ZONOS3 ${path} が失敗しました（HTTP ${response.status}）。`,
    );
  }

  return response;
}

export async function registerZonosEmbedding(
  baseUrl: string,
  embeddingBase64: string,
  signal?: AbortSignal,
): Promise<ZonosSpeaker> {
  const sessionId = crypto.randomUUID();
  const response = await postZonos(
    baseUrl,
    "/v2/speakers",
    sessionId,
    {
      label: "Peramo voice",
      speaker_embedding_base64: embeddingBase64,
      speaker_embedding_name: "voice.npy",
    },
    signal,
  );
  const speaker = (await response.json()) as { id?: unknown };

  if (typeof speaker.id !== "string" || !speaker.id) {
    throw new Error("ZONOS3から話者IDを取得できませんでした。");
  }

  return { baseUrl, sessionId, speakerId: speaker.id };
}

export async function generateZonosSpeech(
  speaker: ZonosSpeaker,
  text: string,
  language: SpeechLanguageCode,
  signal?: AbortSignal,
): Promise<Blob> {
  const trimmedText = text.trim();
  if (!trimmedText) throw new Error("読み上げる文章がありません。");

  const response = await postZonos(
    speaker.baseUrl,
    "/v2/generate",
    speaker.sessionId,
    {
      text: trimmedText,
      language: zonosLanguageCodes[language],
      speaker_mode: "embedding",
      speaker_embedding_id: speaker.speakerId,
      speaker_cfg_scale: SPEAKER_CFG_SCALE,
      stream: false,
      format: "wav",
    },
    signal,
  );
  const audio = await response.blob();

  if (audio.type !== "audio/wav" || audio.size <= 44) {
    throw new Error("ZONOS3からWAV音声を取得できませんでした。");
  }

  return audio;
}
