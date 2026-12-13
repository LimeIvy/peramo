import { create } from "zustand";
import { persist } from "zustand/middleware";

export const speechThresholds = [-60, -55, -50, -45, -40, -35, -30, -25, -20];

type AudioSettings = {
  micThresholdDb: number;
  outputThresholdDb: number;
  setThreshold: (input: "micThresholdDb" | "outputThresholdDb", value: number) => void;
};

export const useConversationAudioSettings = create<AudioSettings>()(
  persist((set) => ({
    micThresholdDb: -50,
    outputThresholdDb: -40,
    setThreshold: (input, value) => set({ [input]: value }),
  }), { name: "conversation-audio-settings" }),
);
