import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SpeechRequest } from "./ttsApi";

export type TtsProvider = SpeechRequest["provider"];

type TtsStore = {
  provider: TtsProvider;
  setProvider: (provider: TtsProvider) => void;
};

export const useTtsStore = create<TtsStore>()(
  persist(
    (set) => ({
      provider: "cosyvoice",
      setProvider: (provider) => set({ provider }),
    }),
    {
      name: "tts-settings",
      partialize: (state) => ({ provider: state.provider }),
    },
  ),
);
