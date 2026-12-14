import { useUiMessages } from "@/common/data/uiMessages";
import AppButton from "@/common/components/ui/button";
import { prepareTranslation, prepareWhisper, useLocalStartup } from "./localStartup";

export default function StartupStatus() {
  const labels = useUiMessages();
  const translation = useLocalStartup((state) => state.translation);
  const whisper = useLocalStartup((state) => state.whisper);
  const starting = [
    translation.status === "starting" && labels.translation,
    whisper.status === "starting" && "Whisper",
  ].filter(Boolean);

  if (starting.length === 0 && translation.status !== "error" && whisper.status !== "error") return null;

  return (
    <div className="space-y-2 border-b border-button-border bg-button-surface px-4 py-3 text-sm">
      {starting.length > 0 && <p role="status">{labels.preparing.replace("{models}", starting.join(" / "))}</p>}
      {translation.status === "error" && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="wrap-anywhere text-red-700">{labels.translationFailed} {translation.message}</p>
          <AppButton variant="secondary" onPress={() => void prepareTranslation()}>{labels.retry}</AppButton>
        </div>
      )}
      {whisper.status === "error" && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="wrap-anywhere text-red-700">{labels.whisperFailed} {whisper.message}</p>
          <AppButton variant="secondary" onPress={() => void prepareWhisper()}>{labels.retry}</AppButton>
        </div>
      )}
    </div>
  );
}
