import { uiMessages } from "@/common/data/uiMessages";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { create } from "zustand";
import { useWhisperModelSelection, useWhisperModelStore } from "@/features/stt/whisperModelStore";
import { useTtsStore } from "@/features/tts/ttsStore";
import { applyZonosProvider } from "@/features/tts/zonosRuntime";

type StartupStatus = { status: "idle" | "starting" | "ready" } | { status: "error"; message: string };

export const useLocalStartup = create<{ translation: StartupStatus; whisper: StartupStatus }>(() => ({
  translation: { status: "idle" },
  whisper: { status: "idle" },
}));

let initialized = false;
let whisperRevision = 0;
let preloadedWhisper: string | undefined;

export async function prepareTranslation() {
  if (useLocalStartup.getState().translation.status === "starting") return;
  useLocalStartup.setState({ translation: { status: "starting" } });
  try {
    await invoke("prepare_translation_server");
    const deadline = Date.now() + 60_000;
    do {
      if (await invoke<boolean>("check_server_health")) {
        useLocalStartup.setState({ translation: { status: "ready" } });
        return;
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 500));
    } while (Date.now() < deadline);
    throw new Error(uiMessages[useUiLocaleStore.getState().locale].connectionFailed);
  } catch (error) {
    useLocalStartup.setState({ translation: { status: "error", message: error instanceof Error ? error.message : String(error) } });
  }
}

export async function prepareWhisper() {
  const request = ++whisperRevision;
  const { selectedModelId } = useWhisperModelSelection.getState();
  useLocalStartup.setState({ whisper: { status: "starting" } });
  try {
    const id = await invoke<string>("warm_up_whisper", { modelId: selectedModelId });
    if (request !== whisperRevision) return;
    preloadedWhisper = id;
    useLocalStartup.setState({ whisper: { status: "ready" } });
    if (selectedModelId === null) useWhisperModelSelection.setState({ selectedModelId: id });
  } catch (error) {
    if (request === whisperRevision) {
      useLocalStartup.setState({ whisper: { status: "error", message: error instanceof Error ? error.message : String(error) } });
    }
  }
}

export function initializeLocalRuntime() {
  if (initialized || !isTauri()) return;
  initialized = true;
  useWhisperModelSelection.subscribe((state, previous) => {
    const alreadyReady = state.selectedModelId === preloadedWhisper && useLocalStartup.getState().whisper.status === "ready";
    if (state.selectedModelId !== previous.selectedModelId && !alreadyReady) {
      void prepareWhisper();
    }
  });
  useTtsStore.subscribe((state, previous) => {
    if (state.provider !== previous.provider) void applyZonosProvider(state.provider);
  });

  void prepareTranslation();
  void useWhisperModelStore.getState().loadModels();
  if (useLocalStartup.getState().whisper.status !== "ready") void prepareWhisper();
  void applyZonosProvider(useTtsStore.getState().provider);
}
