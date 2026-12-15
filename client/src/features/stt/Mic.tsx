import { useEffect, useRef, useState } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import MicButton from "../../common/components/ui/mic-button";
import { getSpeechLanguage, type SpeechLanguageCode } from "@/common/data/speechLanguages";
import { useLanguageStore } from "@/features/translation/languageStore";
import { useTranslationStore } from "@/features/translation/translationStore";
import { useMicStore } from "./micStore";
import { useConversationAudioSettings } from "./conversationAudioSettings";
import { useMicrophoneSelection } from "./useMicrophoneSelection";
import { useWhisperModelSelection } from "./whisperModelStore";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { sttMessages } from "./sttMessages";

type RecordingEvent =
  | { kind: "update"; confirmed: string[]; interim: string }
  | { kind: "finished" }
  | { kind: "error"; message: string };

type Session = {
  id: string;
  started: Promise<void>;
};

type MicProps = {
  language: SpeechLanguageCode;
};

export default function Mic({ language }: MicProps) {
  const { selectedDeviceId: deviceId, error: deviceError } = useMicrophoneSelection();
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const recordingStatus = useMicStore((state) => state.recordingStatus);
  const addSegment = useTranslationStore((state) => state.addSegment);
  const locale = useUiLocaleStore((state) => state.locale);
  const notice = error ? `${sttMessages[locale].recordFailed} ${error}` : (isTauri() ? deviceError : null);

  useEffect(() => () => {
    const session = sessionRef.current;
    if (!session) return;
    sessionRef.current = null;
    const mic = useMicStore.getState();
    mic.setInterimText("");
    mic.setRecordingStatus("transcribing");
    void session.started
      .then(() => invoke("stop_recording", { sessionId: session.id }))
      .catch(console.error)
      .finally(() => mic.setRecordingStatus("idle"));
  }, []);

  const handleRecordingChange = async (nextIsRecording: boolean) => {
    const mic = useMicStore.getState();

    const finish = (message: string | null = null) => {
      sessionRef.current = null;
      mic.setInterimText("");
      mic.setRecordingStatus("idle");
      setError(message);
    };

    if (!nextIsRecording) {
      const session = sessionRef.current;
      if (mic.recordingStatus !== "recording" || !session) return;
      mic.setRecordingStatus("transcribing");
      try {
        await invoke("stop_recording", { sessionId: session.id });
      } catch (cause) {
        if (sessionRef.current === session) finish(String(cause));
      }
      return;
    }

    if (mic.recordingStatus !== "idle" || !deviceId) return;
    mic.setRecordingStatus("starting");
    setError(null);

    const id = crypto.randomUUID();
    const languages = { sourceLanguage: language, targetLanguage: useLanguageStore.getState().targetLanguage };
    const { micThresholdDb } = useConversationAudioSettings.getState();
    const started = Promise.resolve().then(() => {
      const events = new Channel<RecordingEvent>((event) => {
        if (sessionRef.current?.id !== id) return;
        if (event.kind === "update") {
          event.confirmed.forEach((text) => addSegment(text, "self", languages));
          mic.setInterimText(event.interim);
        } else {
          finish(event.kind === "error" ? event.message : null);
        }
      });
      return invoke<void>("start_recording", {
        sessionId: id,
        deviceId,
        modelId: useWhisperModelSelection.getState().selectedModelId,
        thresholdDb: micThresholdDb,
        language: getSpeechLanguage(language).whisper,
        events,
      });
    });
    sessionRef.current = { id, started };
    try {
      await started;
      if (sessionRef.current?.id === id) mic.setRecordingStatus("recording");
    } catch (cause) {
      if (sessionRef.current?.id === id) finish(String(cause));
    }
  };

  return (
    <div className="relative flex shrink-0">
      <MicButton
        type="button"
        isLoading={recordingStatus === "starting" || recordingStatus === "transcribing"}
        isRecording={recordingStatus === "recording" || recordingStatus === "transcribing"}
        isDisabled={!deviceId && recordingStatus !== "recording"}
        onRecordingChange={handleRecordingChange}
      />
      {notice && (
        <p role="alert" className="absolute bottom-full right-0 mb-3 w-64 rounded-button border border-red-200 bg-red-50 p-3 text-sm text-red-700 wrap-anywhere">
          {notice}
        </p>
      )}
    </div>
  );
}
