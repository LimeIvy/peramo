import { Label, ProgressBar } from "@heroui/react";
import AppButton from "@/common/components/ui/button";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import type { ZonosRuntimeStatus } from "./zonosRuntime";

const labels = {
  ja: {
    installing: "ZONOS3-Miniをインストール中…",
    starting: "ZONOS3-Miniを起動中…",
    stopping: "ZONOS3-Miniを停止中…",
    ready: "ZONOS3-Miniの準備ができました。読み上げには音声プロファイルが必要です。",
    retry: "再試行",
  },
  en: {
    installing: "Installing ZONOS3-Mini…",
    starting: "Starting ZONOS3-Mini…",
    stopping: "Stopping ZONOS3-Mini…",
    ready: "ZONOS3-Mini is ready. Speech requires a voice profile.",
    retry: "Retry",
  },
};

const downloadLabels: Record<string, Record<UiLocale, string>> = {
  "zonos3-runtime": { ja: "ランタイム", en: "Runtime" },
  "zonos3-backbone-ptq.gguf": { ja: "音声生成モデル", en: "Speech model" },
  "zonos3-zac-keep2.gguf": { ja: "音声デコーダー", en: "Audio decoder" },
  "zonos3-spk-encoder.gguf": { ja: "話者エンコーダー", en: "Speaker encoder" },
};

export default function ZonosPreparation({ state, locale, onRetry }: {
  state: ZonosRuntimeStatus;
  locale: UiLocale;
  onRetry: () => void;
}) {
  if (state.status === "idle") return null;
  const text = labels[locale];
  const progress = state.status === "installing" ? state.progress : undefined;
  const downloadLabel = progress ? downloadLabels[progress.modelId]?.[locale] : undefined;
  const percent = progress?.totalBytes
    ? Math.min(100, Math.floor(progress.downloadedBytes / progress.totalBytes * 100))
    : undefined;

  return (
    <div className="mx-4 space-y-3 rounded-button border border-button-border bg-button-surface p-4 text-sm shadow-secondary">
      {state.status === "error" ? (
        <>
          <p role="alert" className="wrap-anywhere text-red-700">{state.message}</p>
          <AppButton variant="secondary" onPress={onRetry}>{text.retry}</AppButton>
        </>
      ) : state.status === "installing" ? (
        <ProgressBar size="lg" value={percent} isIndeterminate={percent === undefined} className="gap-x-3 gap-y-2">
          <Label className="font-semibold text-button-text">
            {text.installing}{downloadLabel && `（${downloadLabel}）`}
          </Label>
          {percent !== undefined && <ProgressBar.Output className="font-bold tabular-nums" />}
          <ProgressBar.Track className="rounded-full bg-button-border">
            <ProgressBar.Fill className="rounded-full bg-primary" />
          </ProgressBar.Track>
        </ProgressBar>
      ) : (
        <p role="status" className="font-medium text-slate-600">{text[state.status]}</p>
      )}
    </div>
  );
}
