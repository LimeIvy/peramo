import { invoke } from "@tauri-apps/api/core";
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
  speaker: Promise<ZonosSpeaker>;
} | undefined;

export async function getDevZonosSpeaker(signal?: AbortSignal): Promise<ZonosSpeaker> {
  const embedding = import.meta.env.VITE_DEV_ZONOS_EMBEDDING as string | undefined;
  if (!import.meta.env.DEV || !embedding) {
    throw new Error("開発用の検証データを設定してTauriを起動してください。");
  }

  const result = await getZonosStatus();
  signal?.throwIfAborted();
  if (result.status === "failed") throw new Error(result.message);
  if (result.status !== "ready") {
    throw new Error("設定画面でZONOS3を起動し、準備が完了してから再試行してください。");
  }

  if (registration?.generation !== result.generation || registration.baseUrl !== result.baseUrl) {
    const entry = {
      baseUrl: result.baseUrl,
      generation: result.generation,
      speaker: registerZonosEmbedding(result.baseUrl, embedding, AbortSignal.timeout(10_000)),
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
