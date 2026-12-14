import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { studyMessages } from "./studyMessages";
import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMicStore } from "@/features/stt/micStore";
import { useSpeech } from "@/features/tts/useSpeech";
import { cancelVoiceCapture } from "@/features/voice-registration/voiceCapture";
import { StudyAudioControls, type StudyAudioPhase } from "./StudyAudioControls";
import type { StudyPhrase } from "./StudyPracticePanel";
import { studyRecordingCache, studySampleCache } from "./studyAudioCache";

const recordingLimitMs = 45_000;

type RecordingPhase = Exclude<StudyAudioPhase, "loading-sample" | "playing-sample">;
type Capture = {
  id: string;
  phase: "starting-recording" | "recording" | "finishing-recording";
  timeout?: ReturnType<typeof setTimeout>;
};

type RecordingError = { key: "captureFailed" | "startFailed" | "playFailed"; detail?: string };

export function StudyPracticeAudio({ phrase }: { phrase: StudyPhrase }) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = studyMessages[locale];
  const speech = useSpeech(phrase.targetLanguage, studySampleCache);
  const stopSample = speech.stop;
  const [recordingPhase, setRecordingPhase] = useState<RecordingPhase>("idle");
  const [errorSource, setErrorSource] = useState<"sample" | "recording">("sample");
  const [recordingError, setRecordingError] = useState<RecordingError>();
  const captureRef = useRef<Capture | null>(null);
  const playbackRef = useRef<{ audio: HTMLAudioElement; url: string } | null>(null);
  const hasRecording = useSyncExternalStore(studyRecordingCache.subscribe, () => Boolean(studyRecordingCache.get(phrase.id)));

  const releasePlayback = useCallback(() => {
    const playback = playbackRef.current;
    if (!playback) return;
    playbackRef.current = null;
    playback.audio.onended = null;
    playback.audio.onerror = null;
    playback.audio.pause();
    playback.audio.removeAttribute("src");
    playback.audio.load();
    URL.revokeObjectURL(playback.url);
  }, []);

  useEffect(() => {
    const releaseRecording = () => {
      const capture = captureRef.current;
      captureRef.current = null;
      if (capture) {
        clearTimeout(capture.timeout);
        void cancelVoiceCapture(capture.id).catch(() => {});
      }
      releasePlayback();
    };
    const onPageHide = () => {
      releaseRecording();
      stopSample();
      setRecordingPhase("idle");
    };
    const unsubscribe = studyRecordingCache.subscribe(() => {
      if (playbackRef.current && !studyRecordingCache.get(phrase.id)) {
        releasePlayback();
        setRecordingPhase("idle");
      }
    });
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      unsubscribe();
      releaseRecording();
    };
  }, [phrase.id, releasePlayback, stopSample]);

  async function finishCapture(capture: Capture) {
    if (captureRef.current !== capture || capture.phase !== "recording") return;
    clearTimeout(capture.timeout);
    capture.phase = "finishing-recording";
    setRecordingPhase(capture.phase);
    try {
      const wav = await invoke<ArrayBuffer>("finish_practice_capture", { captureId: capture.id });
      if (captureRef.current === capture) {
        studyRecordingCache.set(phrase.id, new Blob([wav], { type: "audio/wav" }));
      }
    } catch (error) {
      if (captureRef.current === capture) {
        void cancelVoiceCapture(capture.id).catch(() => {});
        setRecordingError({ key: "captureFailed", detail: String(error) });
      }
    } finally {
      if (captureRef.current === capture) {
        captureRef.current = null;
        setRecordingPhase("idle");
      }
    }
  }

  async function startCapture() {
    const capture: Capture = { id: crypto.randomUUID(), phase: "starting-recording" };
    captureRef.current = capture;
    setRecordingPhase(capture.phase);
    setErrorSource("recording");
    setRecordingError(undefined);
    try {
      await invoke("start_practice_capture", {
        captureId: capture.id,
        deviceId: useMicStore.getState().micDeviceId || null,
      });
      if (captureRef.current !== capture) {
        await cancelVoiceCapture(capture.id);
        return;
      }
      capture.phase = "recording";
      setRecordingPhase(capture.phase);
      capture.timeout = setTimeout(() => { void finishCapture(capture); }, recordingLimitMs);
    } catch (error) {
      if (captureRef.current === capture) {
        captureRef.current = null;
        setRecordingPhase("idle");
        setRecordingError({ key: "startFailed", detail: String(error) });
      }
    }
  }

  function toggleRecording() {
    const capture = captureRef.current;
    if (capture) {
      void finishCapture(capture);
    } else if (speech.status === "idle" && !playbackRef.current) {
      void startCapture();
    }
  }

  function togglePlayback() {
    if (playbackRef.current) {
      releasePlayback();
      setRecordingPhase("idle");
      return;
    }
    if (captureRef.current || speech.status !== "idle") return;
    const recording = studyRecordingCache.get(phrase.id);
    if (!recording) return;

    setErrorSource("recording");
    setRecordingError(undefined);
    const url = URL.createObjectURL(recording);
    const audio = new Audio(url);
    playbackRef.current = { audio, url };
    setRecordingPhase("playing-recording");
    const finish = (failed: boolean) => {
      if (playbackRef.current?.audio !== audio) return;
      releasePlayback();
      setRecordingPhase("idle");
      if (failed) setRecordingError({ key: "playFailed" });
    };
    audio.onended = () => finish(false);
    audio.onerror = () => finish(true);
    void audio.play().catch(() => finish(true));
  }

  function toggleSample() {
    if (captureRef.current || playbackRef.current) return;
    setErrorSource("sample");
    if (speech.status === "idle") void speech.play(phrase.translatedText);
    else stopSample();
  }

  const phase = speech.status === "loading" ? "loading-sample"
    : speech.status === "playing" ? "playing-sample" : recordingPhase;
  const recordingMessage = recordingError && [labels[recordingError.key], recordingError.detail].filter(Boolean).join(" ");
  return (
    <StudyAudioControls
      phase={phase}
      hasRecording={hasRecording}
      error={errorSource === "sample" ? speech.error ?? undefined : recordingMessage}
      onSamplePress={toggleSample}
      onRecordPress={toggleRecording}
      onRecordingPress={togglePlayback}
    />
  );
}
