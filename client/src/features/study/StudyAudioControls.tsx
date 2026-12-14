import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { studyMessages } from "./studyMessages";
import { LoaderCircle, Mic, Play, Square } from "lucide-react";
import AppButton from "@/common/components/ui/button";

export type StudyAudioPhase = "idle" | "loading-sample" | "playing-sample" |
  "starting-recording" | "recording" | "finishing-recording" | "playing-recording";

export type StudyAudioControlsProps = {
  phase: StudyAudioPhase;
  hasRecording: boolean;
  error?: string;
  onSamplePress: () => void;
  onRecordPress: () => void;
  onRecordingPress: () => void;
};

export function StudyAudioControls({
  phase, hasRecording, error, onSamplePress, onRecordPress, onRecordingPress,
}: StudyAudioControlsProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = studyMessages[locale];
  const loadingSample = phase === "loading-sample";
  const playingSample = phase === "playing-sample";
  const recording = phase === "recording";
  const startingRecording = phase === "starting-recording";
  const finishingRecording = phase === "finishing-recording";
  const preparingRecording = startingRecording || finishingRecording;
  const playingRecording = phase === "playing-recording";
  const PracticeIcon = recording ? Square : Mic;
  const SampleIcon = loadingSample ? LoaderCircle : playingSample ? Square : Play;
  const RecordingIcon = playingRecording ? Square : Play;

  return (
    <div role="group" aria-label={labels.audio} className="space-y-3">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3">
        <AppButton
          className="h-auto w-full gap-2 px-3 py-2 whitespace-normal"
          isDisabled={recording || preparingRecording || playingRecording}
          onPress={onSamplePress}
        >
          <SampleIcon aria-hidden="true" className={loadingSample ? "size-4 animate-spin" : "size-4"} />
          {loadingSample ? labels.cancelSample : playingSample ? labels.stopSample : labels.playSample}
        </AppButton>
        <AppButton
          variant="secondary"
          className="h-auto w-full gap-2 px-3 py-2 whitespace-normal"
          isDisabled={loadingSample || playingSample || playingRecording}
          isPending={preparingRecording}
          onPress={onRecordPress}
        >
          <PracticeIcon aria-hidden="true" className="size-4" />
          {startingRecording ? labels.starting : finishingRecording ? labels.processing : recording ? labels.stop : labels.record}
        </AppButton>
      </div>
      {hasRecording && (
        <AppButton
          variant="secondary"
          className="h-auto w-full gap-2 px-3 py-2 whitespace-normal"
          isDisabled={loadingSample || playingSample || recording || preparingRecording}
          onPress={onRecordingPress}
        >
          <RecordingIcon aria-hidden="true" className="size-4" />
          {playingRecording ? labels.stopMine : labels.playMine}
        </AppButton>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
