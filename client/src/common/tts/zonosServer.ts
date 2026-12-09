import { invoke } from "@tauri-apps/api/core";
import { bytesToBase64 } from "@/common/lib/base64";
import { loadSelectedVoiceProfile } from "./voiceProfiles";
import { registerZonosEmbedding, type ZonosSpeaker } from "./zonosApi";

type ZonosStatus =
  | { status: "stopped" | "starting" }
  | { status: "ready"; baseUrl: string; generation: number }
  | { status: "failed"; message: string };

export function getZonosStatus() {
  return invoke<ZonosStatus>("get_zonos_server_status");
}

let registration: {
  source: string;
  baseUrl: string;
  generation: number;
  speaker: Promise<ZonosSpeaker>;
} | undefined;

export async function getReadyZonos() {
  const result = await getZonosStatus();
  if (result.status === "failed") throw new Error(result.message);
  if (result.status === "starting") throw new Error("ZONOS3は起動中です。準備ができてから再試行してください。");
  if (result.status !== "ready") {
    throw new Error("設定画面でZONOS3を起動し、準備が完了してから再試行してください。");
  }
  return result;
}

export async function getZonosSpeaker(
  signal?: AbortSignal,
  { allowDevFallback = false }: { allowDevFallback?: boolean } = {},
): Promise<ZonosSpeaker> {
  const saved = await loadSelectedVoiceProfile();
  signal?.throwIfAborted();
  const devEmbedding = import.meta.env.DEV && allowDevFallback
    ? import.meta.env.VITE_DEV_ZONOS_EMBEDDING as string | undefined
    : undefined;
  const embedding = saved ? bytesToBase64(Uint8Array.from(saved.embeddingNpy)) : devEmbedding;
  if (!embedding) {
    throw new Error("「声を生成」タブで音声プロファイルを登録してください。");
  }

  const result = await getReadyZonos();
  signal?.throwIfAborted();
  const source = saved?.profile.id ?? "dev";
  if (registration?.generation !== result.generation || registration.baseUrl !== result.baseUrl ||
      registration.source !== source) {
    const entry = {
      source,
      baseUrl: result.baseUrl,
      generation: result.generation,
      speaker: registerZonosEmbedding(result.baseUrl, embedding, AbortSignal.timeout(10_000), saved?.profile.name),
    };
    registration = entry;
    void entry.speaker.catch(() => {
      if (registration === entry) registration = undefined;
    });
  }

  const speaker = await registration.speaker;
  signal?.throwIfAborted();
  return speaker;
}
