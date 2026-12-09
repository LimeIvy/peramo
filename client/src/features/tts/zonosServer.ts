import { invoke } from "@tauri-apps/api/core";
import { bytesToBase64 } from "@/common/lib/base64";
import { loadSelectedVoiceProfile, loadVoiceProfile } from "@/features/voice-registration/voiceProfiles";
import { registerZonosEmbedding, type ZonosSpeaker } from "./zonosApi";

type ZonosStatus =
  | { status: "stopped" | "starting" }
  | { status: "ready"; baseUrl: string; generation: number }
  | { status: "failed"; message: string };

export function getZonosStatus() {
  return invoke<ZonosStatus>("get_zonos_server_status");
}

let registration: {
  baseUrl: string;
  generation: number;
  speakers: Map<string, Promise<ZonosSpeaker>>;
} | undefined;

export async function getReadyZonos() {
  const result = await getZonosStatus();
  if (result.status === "failed") throw new Error(result.message);
  if (result.status === "starting") throw new Error("ZONOS3は起動中です。準備ができてから再試行してください。");
  if (result.status !== "ready") {
    throw new Error("設定の「読み上げ」でローカルを選択し、ZONOS3の準備完了を待ってください。");
  }
  return result;
}

export async function getZonosSpeaker(
  signal?: AbortSignal,
  { allowDevFallback = false, profileId }: { allowDevFallback?: boolean; profileId?: string } = {},
): Promise<ZonosSpeaker> {
  const saved = profileId === undefined ? await loadSelectedVoiceProfile() : await loadVoiceProfile(profileId);
  signal?.throwIfAborted();
  const devEmbedding = import.meta.env.DEV && allowDevFallback && profileId === undefined
    ? import.meta.env.VITE_DEV_ZONOS_EMBEDDING as string | undefined
    : undefined;
  const embedding = saved ? bytesToBase64(Uint8Array.from(saved.embeddingNpy)) : devEmbedding;
  if (!embedding) {
    throw new Error("「声を生成」タブで音声プロファイルを登録してください。");
  }

  const result = await getReadyZonos();
  signal?.throwIfAborted();
  const source = saved?.profile.id ?? "dev";
  if (registration?.generation !== result.generation || registration.baseUrl !== result.baseUrl) {
    registration = {
      baseUrl: result.baseUrl,
      generation: result.generation,
      speakers: new Map(),
    };
  }
  const { speakers } = registration;
  let pendingSpeaker = speakers.get(source);
  if (!pendingSpeaker) {
    const entry = registerZonosEmbedding(result.baseUrl, embedding, AbortSignal.timeout(10_000), saved?.profile.name);
    speakers.set(source, entry);
    pendingSpeaker = entry;
    void entry.catch(() => {
      if (speakers.get(source) === entry) speakers.delete(source);
    });
  }
  const speaker = await pendingSpeaker;
  signal?.throwIfAborted();
  return speaker;
}
