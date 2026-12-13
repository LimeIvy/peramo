import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type RecordingStatus = "idle" | "starting" | "recording" | "transcribing";

type MicStore = {
  micDeviceId: string;
  setMicDeviceId: (micDeviceId: string) => void;
  clearMicDeviceId: () => void;
  recordingStatus: RecordingStatus;
  setRecordingStatus: (recordingStatus: RecordingStatus) => void;
  interimText: string;
  setInterimText: (interimText: string) => void;
};

export const useMicStore = create<MicStore>()(
  persist(
    (set) => ({
      micDeviceId: "",
      recordingStatus: "idle",
      interimText: "",

      setMicDeviceId: (micDeviceId) => {
        set({ micDeviceId });
      },

      clearMicDeviceId: () => {
        set({ micDeviceId: "" });
      },

      setRecordingStatus: (recordingStatus) => {
        set({ recordingStatus });
      },

      setInterimText: (interimText) => {
        set({ interimText });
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
