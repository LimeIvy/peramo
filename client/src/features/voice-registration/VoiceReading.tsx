import type { VoiceError } from "./VoiceError";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { voiceLabels } from "./voiceLabels";
import { useCallback, useEffect, useRef, useState } from "react";
import { verifyTranscript } from "./challenges";
import {
  cancelVoiceCapture, finishVoiceCapture, getVoiceCaptureStatus, previewVoiceCapture,
  startVoiceCapture, type VoiceTake,
} from "./voiceCapture";
import VoiceRecordingPanel, { type RecordingPhase } from "./VoiceRecordingPanel";
import type { VoiceRegistrationSetup } from "./VoiceRegistrationPreparation";

type VoiceReadingProps = {
  setup: VoiceRegistrationSetup;
  script: string;
  onComplete: (take: VoiceTake) => void;
  onCancel: () => void;
};

export default function VoiceReading({ setup, script, onComplete, onCancel }: VoiceReadingProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  const text = voiceLabels[locale];
  const [phase, setPhase] = useState<RecordingPhase>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [take, setTake] = useState<VoiceTake | null>(null);
  const [error, setError] = useState<VoiceError | null>(null);
  const activeCapture = useRef<string | null>(null);
  const stopping = useRef(false);
  const { microphone, whisperModel } = setup;

  useEffect(() => () => {
    const id = activeCapture.current;
    activeCapture.current = null;
    if (id) void cancelVoiceCapture(id).catch(() => {});
  }, []);

  async function startRecording() {
    if (activeCapture.current) return;
    const id = crypto.randomUUID();
    activeCapture.current = id;
    stopping.current = false;
    setPhase("starting");
    setElapsedSeconds(0);
    setTranscript("");
    setTake(null);
    setError(null);
    try {
      await startVoiceCapture(id, microphone.id, whisperModel.id, setup.language);
      if (activeCapture.current !== id) {
        await cancelVoiceCapture(id);
        return;
      }
      setPhase("recording");
    } catch (cause) {
      if (activeCapture.current !== id) return;
      activeCapture.current = null;
      setError({ detail: String(cause) });
      setPhase("idle");
    }
  }

  const stopRecording = useCallback(async () => {
    const id = activeCapture.current;
    if (!id || stopping.current) return;
    stopping.current = true;
    setPhase("checking");
    try {
      const result = await finishVoiceCapture(id);
      if (activeCapture.current !== id) return;
      setTranscript(result?.transcript ?? "");
      if (!result || !verifyTranscript(script, result.transcript, whisperModel.id)) {
        setError(text.wrongScript);
      } else {
        setTake({ samples: new Float32Array(result.samples), sampleRate: result.sampleRate });
      }
    } catch (cause) {
      if (activeCapture.current === id) setError({ detail: String(cause) });
    } finally {
      if (activeCapture.current === id) {
        activeCapture.current = null;
        setPhase("review");
      }
    }
  }, [script, whisperModel.id, text.wrongScript]);

  useEffect(() => {
    const id = activeCapture.current;
    if (phase !== "recording" || !id) return;
    let disposed = false;
    let statusTimer: number | undefined;
    let transcriptTimer: number | undefined;
    let frameCount = 0;
    const isRecording = () => !disposed && activeCapture.current === id && !stopping.current;

    async function updateStatus() {
      if (!id || !isRecording()) return;
      try {
        const status = await getVoiceCaptureStatus(id);
        if (!isRecording()) return;
        setElapsedSeconds(status.elapsedSeconds);
        if (status.expired) {
          void stopRecording();
          return;
        }
      } catch (cause) {
        if (!isRecording()) return;
        stopping.current = true;
        activeCapture.current = null;
        void cancelVoiceCapture(id).catch(() => {});
        setError({ detail: String(cause) });
        setPhase("review");
        return;
      }
      statusTimer = window.setTimeout(() => void updateStatus(), 200);
    }

    async function updateTranscript() {
      if (!id || !isRecording()) return;
      try {
        const preview = await previewVoiceCapture(id, frameCount);
        if (!isRecording()) return;
        if (preview) {
          frameCount = preview.frameCount;
          if (preview.transcript) setTranscript(preview.transcript);
        }
      } catch {
        // The preview is optional. The full transcript is still checked after stopping.
      }
      if (isRecording()) transcriptTimer = window.setTimeout(() => void updateTranscript(), 750);
    }

    void updateStatus();
    transcriptTimer = window.setTimeout(() => void updateTranscript(), 2_000);
    return () => {
      disposed = true;
      window.clearTimeout(statusTimer);
      window.clearTimeout(transcriptTimer);
    };
  }, [phase, stopRecording]);

  return (
    <VoiceRecordingPanel
      script={script}
      scriptLanguage={setup.language}
      microphoneName={microphone.name}
      whisperModelName={whisperModel.name}
      phase={phase}
      elapsedSeconds={elapsedSeconds}
      transcript={transcript}
      canContinue={take !== null}
      error={error}
      onStart={() => void startRecording()}
      onStop={() => void stopRecording()}
      onContinue={() => { if (take) onComplete(take); }}
      onCancel={onCancel}
    />
  );
}
