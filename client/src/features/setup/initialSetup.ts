import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { create } from "zustand";
import { prepareWhisper, useLocalStartup } from "@/app/localStartup";
import { speechLanguages } from "@/common/data/speechLanguages";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { useLanguageStore } from "@/features/translation/languageStore";

const SETUP_KEY = "peramo-initial-models-v2";
const completedV1 = typeof localStorage !== "undefined" && localStorage.getItem("peramo-initial-models-v1") === "done";
const TRANSLATION_MODEL = "plamo-0.8b";

export const setupModels = ["translation", "whisper", "zonos"] as const;
export type SetupModel = (typeof setupModels)[number];

type DownloadProgress = { modelId: string; downloadedBytes: number; totalBytes: number | null };

type SetupStatus =
  | { status: "waiting" | "ready" }
  | { status: "installing"; progress?: DownloadProgress }
  | { status: "error"; message: string };

export type SetupModels = Record<SetupModel, SetupStatus>;

export const useInitialSetup = create<{ completed: boolean; models: SetupModels }>(() => ({
  completed: typeof localStorage !== "undefined" && localStorage.getItem(SETUP_KEY) === "done",
  models: {
    translation: { status: completedV1 ? "ready" : "waiting" },
    whisper: { status: "waiting" },
    zonos: { status: completedV1 ? "ready" : "waiting" },
  },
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
        : payload.modelId.startsWith(model === "whisper" ? "whisper-" : "zonos3-");
      if (!matches) return;

      const percent = payload.totalBytes ? Math.floor(payload.downloadedBytes / payload.totalBytes * 100) : -1;
      if (payload.modelId === previousFile && percent === previousPercent) return;
      previousFile = payload.modelId;
      previousPercent = percent;
      setModelStatus(model, { status: "installing", progress: payload });
    });

    if (model === "translation") await invoke("download_model", { modelId: TRANSLATION_MODEL });
    else if (model === "whisper") {
      await prepareWhisper();
      const { whisper } = useLocalStartup.getState();
      if (whisper.status === "error") throw new Error(whisper.message);
      if (whisper.status !== "ready") {
        setModelStatus(model, { status: "error", message: "" });
        return;
      }
    } else await invoke("install_zonos");
    setModelStatus(model, { status: "ready" });
  } catch (error) {
    setModelStatus(model, { status: "error", message: error instanceof Error ? error.message : String(error) });
  } finally {
    unlisten?.();
  }
}

export function completeInitialSetup() {
  const { completed, models } = useInitialSetup.getState();
  if (completed || !setupModels.every((model) => models[model].status === "ready")) return;

  const { locale } = useUiLocaleStore.getState();
  const sourceLanguage = speechLanguages.find(({ code }) => code.startsWith(`${locale}-`))?.code;
  if (sourceLanguage) {
    const { targetLanguage } = useLanguageStore.getState();
    const fallbackTarget = sourceLanguage === "en-US" ? "ja-JP" : "en-US";
    useLanguageStore.setState({
      sourceLanguage,
      targetLanguage: sourceLanguage === targetLanguage ? fallbackTarget : targetLanguage,
    });
  }

  localStorage.setItem(SETUP_KEY, "done");
  useInitialSetup.setState({ completed: true });
}
