import AppButton from "@/common/components/ui/button";
import { prepareTranslation, prepareWhisper, useLocalStartup } from "./localStartup";

export default function StartupStatus() {
  const translation = useLocalStartup((state) => state.translation);
  const whisper = useLocalStartup((state) => state.whisper);
  const starting = [
    translation.status === "starting" && "翻訳モデル",
    whisper.status === "starting" && "Whisper",
  ].filter(Boolean);

  if (starting.length === 0 && translation.status !== "error" && whisper.status !== "error") return null;

  return (
    <div className="space-y-2 border-b border-button-border bg-button-surface px-4 py-3 text-sm">
      {starting.length > 0 && <p role="status">{starting.join("・")}を準備中…</p>}
      {translation.status === "error" && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="wrap-anywhere text-red-700">翻訳モデルを準備できませんでした。{translation.message}</p>
          <AppButton variant="secondary" onPress={() => void prepareTranslation()}>再試行</AppButton>
        </div>
      )}
      {whisper.status === "error" && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="wrap-anywhere text-red-700">Whisperを準備できませんでした。{whisper.message}</p>
          <AppButton variant="secondary" onPress={() => void prepareWhisper()}>再試行</AppButton>
        </div>
      )}
    </div>
  );
}
