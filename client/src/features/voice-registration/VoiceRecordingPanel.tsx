import VoiceErrorMessage, { type VoiceError } from "./VoiceError";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { voiceLabels } from "./voiceLabels";
import { Spinner } from "@heroui/react";
import { Mic, RotateCcw, Square } from "lucide-react";
import AppButton from "@/common/components/ui/button";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";

export type RecordingPhase = "idle" | "starting" | "recording" | "checking" | "review";

type VoiceRecordingPanelProps = {
  script: string;
  scriptLanguage: SpeechLanguageCode;
  microphoneName: string;
  whisperModelName: string;
  phase: RecordingPhase;
  elapsedSeconds: number;
  transcript: string;
  canContinue: boolean;
  error: VoiceError | null;
  onStart: () => void;
  onStop: () => void;
  onContinue: () => void;
  onCancel: () => void;
};

export default function VoiceRecordingPanel({
  script, scriptLanguage, microphoneName, whisperModelName, phase, elapsedSeconds, transcript, canContinue, error,
  onStart, onStop, onContinue, onCancel,
}: VoiceRecordingPanelProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  const text = voiceLabels[locale];
  const recording = phase === "recording";
  const busy = phase === "starting" || phase === "checking";
  const elapsed = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{text.recordTitle}</h2>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span role="status" className="inline-flex items-center gap-2">
            {busy && <Spinner aria-hidden="true" size="sm" color="current" />}
            {recording && <span aria-hidden="true" className="size-2.5 rounded-full bg-rose-600" />}
            {text[phase]}
          </span>
          <span aria-label={text.elapsed.replace("{n}", String(elapsedSeconds))} className="tabular-nums text-slate-600">{elapsed}</span>
        </div>
      </div>
      <p className="text-sm text-slate-600">
        {text.recordHint}
      </p>
      <p className="text-sm text-slate-600 wrap-anywhere">
        {text.mic} {microphoneName} / {text.recognition} {whisperModelName}
      </p>
      <p
        aria-label={text.script}
        className="select-none rounded-button border border-button-border bg-button-muted p-4 text-lg font-semibold leading-relaxed sm:p-5"
        onCopy={(event) => event.preventDefault()}
        onContextMenu={(event) => event.preventDefault()}
      >
        <span lang={scriptLanguage}>{script}</span>
      </p>
      <section aria-label={text.transcript} className="space-y-2">
        <h3 className="text-sm font-bold">{text.transcript}</h3>
        <p lang={transcript ? scriptLanguage : undefined} aria-live="polite" className="min-h-20 wrap-anywhere rounded-button border border-button-border bg-button-surface p-3 text-sm leading-relaxed text-slate-700">
          {transcript || (recording ? text.liveHint : text.transcriptHint)}
        </p>
      </section>
      {error && <VoiceErrorMessage error={error} summary={text.recordingError} />}
      <div className="flex flex-wrap gap-3">
        {(phase === "idle" || phase === "starting") && (
          <AppButton isDisabled={busy} onPress={onStart}>
            <Mic aria-hidden="true" size={18} /> {text.startRecording}
          </AppButton>
        )}
        {(recording || phase === "checking") && (
          <AppButton isDisabled={busy} onPress={onStop}>
            <Square aria-hidden="true" size={16} fill="currentColor" /> {text.stopRecording}
          </AppButton>
        )}
        {phase === "review" && (
          <>
            {canContinue && <AppButton onPress={onContinue}>{text.continue}</AppButton>}
            <AppButton variant={canContinue ? "secondary" : "primary"} onPress={onStart}>
              <RotateCcw aria-hidden="true" size={18} /> {text.retryRecording}
            </AppButton>
          </>
        )}
        <AppButton variant="secondary" onPress={onCancel}>{text.abort}</AppButton>
      </div>
    </div>
  );
}
