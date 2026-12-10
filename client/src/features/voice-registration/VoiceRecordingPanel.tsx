import { Spinner } from "@heroui/react";
import { Mic, RotateCcw, Square } from "lucide-react";
import AppButton from "@/common/components/ui/button";

export type RecordingPhase = "idle" | "starting" | "recording" | "checking" | "review";

type VoiceRecordingPanelProps = {
  script: string;
  microphoneName: string;
  whisperModelName: string;
  phase: RecordingPhase;
  elapsedSeconds: number;
  transcript: string;
  canContinue: boolean;
  error: string | null;
  onStart: () => void;
  onStop: () => void;
  onContinue: () => void;
  onCancel: () => void;
};

const statusText: Record<RecordingPhase, string> = {
  idle: "録音前",
  starting: "マイクを準備中…",
  recording: "録音中",
  checking: "録音を確認中…",
  review: "録音停止",
};

export default function VoiceRecordingPanel({
  script, microphoneName, whisperModelName, phase, elapsedSeconds, transcript, canContinue, error,
  onStart, onStop, onContinue, onCancel,
}: VoiceRecordingPanelProps) {
  const recording = phase === "recording";
  const busy = phase === "starting" || phase === "checking";
  const elapsed = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">台本を録音</h2>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span role="status" className="inline-flex items-center gap-2">
            {busy && <Spinner aria-hidden="true" size="sm" color="current" />}
            {recording && <span aria-hidden="true" className="size-2.5 rounded-full bg-rose-600" />}
            {statusText[phase]}
          </span>
          <span aria-label={`録音 ${elapsedSeconds} 秒`} className="tabular-nums text-slate-600">{elapsed}</span>
        </div>
      </div>
      <p className="text-sm text-slate-600">
        台本を最後まで、普段の話し方で読み上げてください。録音は最長45秒です。
      </p>
      <p className="text-sm text-slate-600 wrap-anywhere">
        マイク {microphoneName} ／ 認識モデル {whisperModelName}
      </p>
      <p
        aria-label="読み上げる台本"
        className="select-none rounded-button border border-button-border bg-button-muted p-4 text-lg font-semibold leading-relaxed sm:p-5"
        onCopy={(event) => event.preventDefault()}
        onContextMenu={(event) => event.preventDefault()}
      >
        {script}
      </p>
      <section aria-label="文字起こし" className="space-y-2">
        <h3 className="text-sm font-bold">文字起こし</h3>
        <p aria-live="polite" className="min-h-20 wrap-anywhere rounded-button border border-button-border bg-button-surface p-3 text-sm leading-relaxed text-slate-700">
          {transcript || (recording ? "話した内容をここに表示します。" : "録音した内容がここに表示されます。")}
        </p>
      </section>
      {error && <p role="alert" className="text-sm text-red-700 wrap-anywhere">{error}</p>}
      <div className="flex flex-wrap gap-3">
        {(phase === "idle" || phase === "starting") && (
          <AppButton isDisabled={busy} onPress={onStart}>
            <Mic aria-hidden="true" size={18} /> 録音を開始
          </AppButton>
        )}
        {(recording || phase === "checking") && (
          <AppButton isDisabled={busy} onPress={onStop}>
            <Square aria-hidden="true" size={16} fill="currentColor" /> 録音を停止
          </AppButton>
        )}
        {phase === "review" && (
          <>
            {canContinue && <AppButton onPress={onContinue}>この録音で進む</AppButton>}
            <AppButton variant={canContinue ? "secondary" : "primary"} onPress={onStart}>
              <RotateCcw aria-hidden="true" size={18} /> 録り直す
            </AppButton>
          </>
        )}
        <AppButton variant="secondary" onPress={onCancel}>中止</AppButton>
      </div>
    </div>
  );
}
