import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { create } from "zustand";

const SETUP_KEY = "peramo-initial-models-v1";
const TRANSLATION_MODEL = "plamo-0.8b";

export const setupModels = ["translation", "zonos"] as const;
export type SetupModel = (typeof setupModels)[number];

type DownloadProgress = { modelId: string; downloadedBytes: number; totalBytes: number | null };

type SetupStatus =
  | { status: "waiting" | "ready" }
  | { status: "installing"; progress?: DownloadProgress }
  | { status: "error"; message: string };

export type SetupModels = Record<SetupModel, SetupStatus>;

export const useInitialSetup = create<{ completed: boolean; models: SetupModels }>(() => ({
  completed: typeof localStorage !== "undefined" && localStorage.getItem(SETUP_KEY) === "done",
  models: { translation: { status: "waiting" }, zonos: { status: "waiting" } },
}));

export function needsInitialSetup(completed: boolean) {
  return !completed && import.meta.env.MODE === "windows-setup" && isTauri();
}

function setModelStatus(model: SetupModel, status: SetupStatus) {
  useInitialSetup.setState((state) => ({ models: { ...state.models, [model]: status } }));
}

export async function installInitialModel(model: SetupModel) {
  const { status } = useInitialSetup.getState().models[model];
  if (status === "installing" || status === "ready") return;

  setModelStatus(model, { status: "installing" });
  let unlisten: (() => void) | undefined;
  try {
    let previousFile: string | undefined;
    let previousPercent = -1;
    unlisten = await listen<DownloadProgress>("model-download-progress", ({ payload }) => {
      const matches = model === "translation"
        ? payload.modelId === TRANSLATION_MODEL
        : payload.modelId.startsWith("zonos3-");
      if (!matches) return;

      const percent = payload.totalBytes ? Math.floor(payload.downloadedBytes / payload.totalBytes * 100) : -1;
      if (payload.modelId === previousFile && percent === previousPercent) return;
      previousFile = payload.modelId;
      previousPercent = percent;
      setModelStatus(model, { status: "installing", progress: payload });
    });

    if (model === "translation") await invoke("download_model", { modelId: TRANSLATION_MODEL });
    else await invoke("install_zonos");
    setModelStatus(model, { status: "ready" });
  } catch (error) {
    setModelStatus(model, { status: "error", message: error instanceof Error ? error.message : String(error) });
  } finally {
    unlisten?.();
  }
}

export function completeInitialSetup() {
  const { models } = useInitialSetup.getState();
  if (!setupModels.every((model) => models[model].status === "ready")) return;

  localStorage.setItem(SETUP_KEY, "done");
  useInitialSetup.setState({ completed: true });
}
