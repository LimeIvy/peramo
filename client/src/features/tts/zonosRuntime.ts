import { ttsText } from "./ttsLabels";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { create } from "zustand";
import type { TtsProvider } from "./ttsStore";
import { getZonosStatus } from "./zonosServer";

type DownloadProgress = { modelId: string; downloadedBytes: number; totalBytes: number | null };

export type ZonosRuntimeStatus =
  | { status: "idle" | "starting" | "ready" | "stopping" }
  | { status: "installing"; progress?: DownloadProgress }
  | { status: "error"; message: string };

export const useZonosRuntime = create<ZonosRuntimeStatus>(() => ({ status: "idle" }));

let revision = 0;
let installation: Promise<void> | undefined;
let processOperation = Promise.resolve();

function installZonos() {
  installation ??= (async () => {
    const unlisten = await listen<DownloadProgress>("model-download-progress", ({ payload }) => {
      if (payload.modelId.startsWith("zonos3-") && useZonosRuntime.getState().status === "installing") {
        useZonosRuntime.setState({ status: "installing", progress: payload }, true);
      }
    });
    try {
      await invoke("install_zonos");
    } finally {
      unlisten();
    }
  })().finally(() => { installation = undefined; });
  return installation;
}

function updateProcess(operation: () => Promise<unknown>) {
  const next = processOperation.then(operation);
  processOperation = next.then(() => {}, () => {});
  return next;
}

export async function applyZonosProvider(provider: TtsProvider) {
  const request = ++revision;
  try {
    if (provider === "cosyvoice") {
      useZonosRuntime.setState({ status: "stopping" }, true);
      await updateProcess(() => invoke("stop_zonos_server"));
      if (request === revision) useZonosRuntime.setState({ status: "idle" }, true);
      return;
    }

    useZonosRuntime.setState({ status: "installing" }, true);
    await installZonos();
    if (request !== revision) return;
    useZonosRuntime.setState({ status: "starting" }, true);
    await updateProcess(async () => {
      if (request === revision) await invoke("start_zonos_server");
    });

    while (request === revision) {
      const result = await getZonosStatus();
      if (request !== revision) return;
      if (result.status === "ready") {
        useZonosRuntime.setState({ status: "ready" }, true);
        return;
      }
      if (result.status === "failed") throw new Error(result.message);
      if (result.status === "stopped") throw new Error(ttsText().stopped);
      await new Promise<void>((resolve) => setTimeout(resolve, 500));
    }
  } catch (error) {
    if (request === revision) {
      useZonosRuntime.setState({ status: "error", message: error instanceof Error ? error.message : String(error) }, true);
    }
  }
}
