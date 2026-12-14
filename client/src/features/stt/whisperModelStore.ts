import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { WhisperDownloadProgress, WhisperModel } from "./WhisperModelList";

type WhisperModelStore = {
  models: WhisperModel[];
  progress: WhisperDownloadProgress | null;
  isLoading: boolean;
  error: { detail: string; modelName?: string } | null;
  loadModels: () => Promise<void>;
  downloadModel: (id: string) => Promise<void>;
  selectModel: (id: string) => void;
};

type WhisperModelSelection = { selectedModelId: string | null };

export const useWhisperModelSelection = create<WhisperModelSelection>()(
  persist<WhisperModelSelection>(
    () => ({ selectedModelId: null }),
    {
      name: "whisper-model-settings",
      storage: createJSONStorage(() => localStorage),
      version: 1,
      migrate: (persisted) => {
        const previous = persisted as Partial<WhisperModelSelection> | null;
        const modelId = previous?.selectedModelId;
        // Let startup select an installed model if the previous choice was removed.
        return { selectedModelId: modelId === "whisper-large-v2" ? null : modelId ?? null };
      },
    },
  ),
);

export const useWhisperModelStore = create<WhisperModelStore>((set, get) => ({
  models: [],
  progress: null,
  isLoading: false,
  error: null,

  loadModels: async () => {
    if (get().isLoading) return;
    set({ isLoading: true, error: null });
    try {
      const models = await invoke<WhisperModel[]>("list_whisper_models");
      set({ models });
    } catch (error) {
      set({ error: { detail: String(error) } });
    } finally {
      set({ isLoading: false });
    }
  },

  downloadModel: async (id) => {
    const { models, progress, isLoading } = get();
    const model = models.find((entry) => entry.id === id);
    if (!model || model.downloaded || progress || isLoading) return;

    set({ progress: { modelId: id, downloadedBytes: 0, totalBytes: model.sizeBytes }, error: null });
    let unlisten: UnlistenFn | undefined;
    try {
      unlisten = await listen<WhisperDownloadProgress>("model-download-progress", ({ payload }) => {
        if (payload.modelId === id && get().progress?.modelId === id) {
          set({ progress: { ...payload, totalBytes: payload.totalBytes ?? model.sizeBytes } });
        }
      });
      await invoke("download_model", { modelId: id });
      await get().loadModels();
    } catch (error) {
      set({ error: { detail: String(error), modelName: model.name } });
    } finally {
      set({ progress: null });
      unlisten?.();
    }
  },

  selectModel: (id) => {
    if (get().models.some((model) => model.id === id && model.downloaded)) {
      useWhisperModelSelection.setState({ selectedModelId: id });
    }
  },
}));
