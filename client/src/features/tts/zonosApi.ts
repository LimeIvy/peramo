import { getSpeechLanguage, type SpeechLanguageCode } from "@/common/data/speechLanguages";
import { bytesToBase64 } from "@/common/lib/base64";

const SPEAKER_CFG_SCALE = 1.0;
const GENERATION_TEMPERATURE = 0.75;
export const ZONOS_SAMPLE_RATE = 44_100;
// The current ZONOS3-Mini model has 10 codebooks. Wait for complete frames.
const ZONOS_CODEBOOKS = 10;

export function isShortZonosUtterance(text: string): boolean {
  const characters = text.match(/[\p{L}\p{N}]/gu) ?? [];
  const usesEastAsianScript = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text);
  return characters.length > 0 && characters.length <= (usesEastAsianScript ? 10 : 20);
}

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
      `ZONOS3 ${path} が失敗しました（HTTP ${response.status}）。`,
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
    throw new Error("ZONOS3から話者IDを取得できませんでした。");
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
    throw new Error("ZONOS3から有効な話者データを取得できませんでした。");
  }
  return data.embedding;
}

function requestZonosAudio(
  speaker: ZonosSpeaker,
  text: string,
  language: SpeechLanguageCode,
  stream: boolean,
  signal?: AbortSignal,
) {
  const trimmedText = text.trim();
  if (!trimmedText) throw new Error("読み上げる文章がありません。");
  const zonosLanguage = getSpeechLanguage(language).zonos;

  return requestZonos(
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
      ...(stream
        ? { stream: true, format: "pcm", stream_decode: "prefix", stream_codebooks: ZONOS_CODEBOOKS }
        : { stream: false, format: "wav" }),
    },
    signal,
  );
}

export async function generateZonosSpeech(
  speaker: ZonosSpeaker,
  text: string,
  language: SpeechLanguageCode,
  signal?: AbortSignal,
): Promise<Blob> {
  const short = isShortZonosUtterance(text);
  for (let attempt = 0; attempt < (short ? 2 : 1); attempt++) {
    signal?.throwIfAborted();
    const response = await requestZonosAudio(speaker, text, language, false, signal);
    const audio = await response.blob();

    if (audio.type !== "audio/wav" || audio.size <= 44) {
      throw new Error("ZONOS3からWAV音声を取得できませんでした。");
    }
    if (!short) return audio;

    // ZONOS3 returns a WAV with a fixed 44-byte header.
    const header = new DataView(await audio.slice(0, 44).arrayBuffer());
    const dataBytes = header.getUint32(40, true);
    const byteRate = header.getUint32(28, true);
    const seconds = dataBytes / byteRate;
    if (dataBytes === audio.size - 44 && seconds >= 0.2 && seconds <= 4) return audio;
  }
  throw new Error("短い文章の音声を正常に生成できませんでした。もう一度お試しください。");
}

export async function* streamZonosSpeech(
  speaker: ZonosSpeaker,
  text: string,
  language: SpeechLanguageCode,
  signal?: AbortSignal,
): AsyncGenerator<Float32Array<ArrayBuffer>> {
  const response = await requestZonosAudio(speaker, text, language, true, signal);
  const contentType = response.headers.get("content-type")?.split(";")[0];
  const rate = response.headers.get("x-audio-sample-rate");
  const channels = response.headers.get("x-audio-channels");
  const format = response.headers.get("x-audio-format");
  if (!response.body || contentType !== "audio/pcm" ||
      (rate !== null && Number(rate) !== ZONOS_SAMPLE_RATE) ||
      (channels !== null && channels !== "1") ||
      (format !== null && format !== "float32")) {
    await response.body?.cancel().catch(() => {});
    throw new Error("ZONOS3から対応するPCM音声を取得できませんでした。");
  }

  const reader = response.body.getReader();
  let remainder = new Uint8Array(0);
  let finished = false;
  try {
    while (true) {
      signal?.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) {
        finished = true;
        if (remainder.length) throw new Error("ZONOS3のPCM音声が不完全です。");
        return;
      }
      let bytes = value;
      if (remainder.length) {
        bytes = new Uint8Array(remainder.length + value.length);
        bytes.set(remainder);
        bytes.set(value, remainder.length);
      }

      const sampleCount = Math.floor(bytes.length / Float32Array.BYTES_PER_ELEMENT);
      remainder = bytes.slice(sampleCount * Float32Array.BYTES_PER_ELEMENT);
      if (!sampleCount) continue;

      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const samples = new Float32Array(sampleCount);
      for (let index = 0; index < sampleCount; index++) {
        samples[index] = view.getFloat32(index * Float32Array.BYTES_PER_ELEMENT, true);
      }
      yield samples;
    }
  } finally {
    if (!finished) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
