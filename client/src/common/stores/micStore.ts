import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type RecordingStatus = "idle" | "starting" | "recording" | "transcribing";

type MicStore = {
  micDeviceId: string;
  setMicDeviceId: (micDeviceId: string) => void;
  clearMicDeviceId: () => void;
  recordingStatus: RecordingStatus;
  setRecordingStatus: (recordingStatus: RecordingStatus) => void;
};

export const useMicStore = create<MicStore>()(
  persist(
    (set) => ({
      micDeviceId: "",
      recordingStatus: "idle",

      setMicDeviceId: (micDeviceId) => {
        set({ micDeviceId });
      },

      clearMicDeviceId: () => {
        set({ micDeviceId: "" });
      },

      setRecordingStatus: (recordingStatus) => {
        set({ recordingStatus });
      },
    }),
    {
      name: "mic-settings",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        micDeviceId: state.micDeviceId,
      }),
    },
  ),
);
