import { create } from "zustand";
import type { SpeechRequest } from "./ttsApi";

type TtsProvider = SpeechRequest["provider"];

type TtsStore = {
  provider: TtsProvider;
  setProvider: (provider: TtsProvider) => void;
};

export const useTtsStore = create<TtsStore>((set) => ({
  provider: "cosyvoice",
  setProvider: (provider) => set({ provider }),
}));
