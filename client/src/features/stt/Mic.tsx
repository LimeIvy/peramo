import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import MicButton from "../../common/components/ui/mic-button";
import { getSpeechLanguage, type SpeechLanguageCode } from "@/common/data/speechLanguages";
import { useLanguageStore } from "@/features/translation/languageStore";
import { useTranslationStore } from "@/features/translation/translationStore";
import { useMicStore } from "./micStore";
import { useWhisperModelSelection } from "./whisperModelStore";

type RecordingResult = {
  sampleCount: number;
  sampleRate: number;
  channels: number;
  durationSeconds: number;
  transcript: string;
};

type MicProps = {
  deviceId: string;
  language: SpeechLanguageCode;
};

export default function Mic({
  deviceId,
  language,
}: MicProps) {
  const [error, setError] = useState<string | null>(null);
  const recordingStatus = useMicStore((state) => state.recordingStatus);
  const addSegment = useTranslationStore((state) => state.addSegment);

  const handleRecordingChange = async (nextIsRecording: boolean) => {
    const { recordingStatus, setRecordingStatus } = useMicStore.getState();
    if (nextIsRecording ? recordingStatus !== "idle" || !deviceId : recordingStatus !== "recording") {
      return;
    }

    setRecordingStatus(nextIsRecording ? "starting" : "transcribing");
    setError(null);

    try {
      if (nextIsRecording) {
        await invoke("start_recording", {
          deviceId,
          modelId: useWhisperModelSelection.getState().selectedModelId,
        });
        setRecordingStatus("recording");
      } else {
        const languages = {
          sourceLanguage: language,
          targetLanguage: useLanguageStore.getState().targetLanguage,
        };
        const recording = await invoke<RecordingResult>("stop_recording", {
          language: getSpeechLanguage(languages.sourceLanguage).whisper,
        });

        if (recording.transcript.trim()) {
          addSegment(recording.transcript, "self", languages);
        }
        setRecordingStatus("idle");
      }
    } catch (error) {
      setError(String(error));
      setRecordingStatus("idle");
    }
  };

  return (
    <div className="relative">
      <MicButton
        isLoading={recordingStatus === "starting" || recordingStatus === "transcribing"}
        isRecording={recordingStatus === "recording"}
        isDisabled={!deviceId && recordingStatus !== "recording"}
        onRecordingChange={handleRecordingChange}
      />
      {error && (
        <p role="alert" className="absolute bottom-full right-0 mb-3 w-64 rounded-button border border-red-200 bg-red-50 p-3 text-sm text-red-700 wrap-anywhere">
          {error}
        </p>
      )}
    </div>
  );
}
