import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SpeechRequest } from "./ttsApi";
import { releaseFeatures } from "@/app/releaseFeatures";

export type TtsProvider = SpeechRequest["provider"];

type TtsStore = {
  provider: TtsProvider;
  setProvider: (provider: TtsProvider) => void;
};

function availableProvider(provider: unknown): TtsProvider {
  return provider === "cosyvoice" && releaseFeatures.cloudSpeech ? "cosyvoice" : "zonos3";
}

export const useTtsStore = create<TtsStore>()(
  persist(
    (set) => ({
      provider: availableProvider("cosyvoice"),
      setProvider: (provider) => set({ provider: availableProvider(provider) }),
    }),
    {
      name: "tts-settings",
      partialize: (state) => ({ provider: state.provider }),
      merge: (saved, current) => {
        const provider = (saved as { provider?: unknown } | undefined)?.provider;
        return { ...current, provider: provider === undefined ? current.provider : availableProvider(provider) };
      },
    },
  ),
);
