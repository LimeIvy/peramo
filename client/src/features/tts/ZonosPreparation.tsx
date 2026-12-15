import { ttsLabels } from "./ttsLabels";
import { Label, ProgressBar } from "@heroui/react";
import AppButton from "@/common/components/ui/button";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import type { ZonosRuntimeStatus } from "./zonosRuntime";
import { Link } from "react-router-dom";
import { useUiMessages } from "@/common/data/uiMessages";

const downloadLabels: Record<string, keyof typeof ttsLabels.ja> = {
  "zonos3-runtime": "runtime",
  "zonos3-backbone-ptq.gguf": "model",
  "zonos3-zac-keep2.gguf": "decoder",
  "zonos3-spk-encoder.gguf": "encoder",
};

export default function ZonosPreparation({ state, locale, hasVoiceProfiles, onRetry }: {
  state: ZonosRuntimeStatus;
  locale: UiLocale;
  hasVoiceProfiles?: boolean;
  onRetry: () => void;
}) {
  const labels = useUiMessages();
  if (state.status === "idle" || (state.status === "ready" && hasVoiceProfiles !== false)) return null;
  const text = ttsLabels[locale];
  const progress = state.status === "installing" ? state.progress : undefined;
  const downloadLabel = progress && downloadLabels[progress.modelId];
  const percent = progress?.totalBytes
    ? Math.min(100, Math.floor(progress.downloadedBytes / progress.totalBytes * 100))
    : undefined;

  return (
    <div className="mx-4 space-y-3 rounded-button border border-button-border bg-button-surface p-4 text-sm shadow-secondary">
      {state.status === "error" ? (
        <>
          <p role="alert" className="text-red-700">{text.setupError}</p>
          <details className="wrap-anywhere">
            <summary className="cursor-pointer">{text.details}</summary>
            {state.message}
          </details>
          <AppButton variant="secondary" onPress={onRetry}>{text.retry}</AppButton>
        </>
      ) : state.status === "installing" ? (
        <ProgressBar size="lg" value={percent} isIndeterminate={percent === undefined} className="gap-x-3 gap-y-2">
          <Label className="font-semibold text-button-text">
            {text.installing}{downloadLabel && ` (${text[downloadLabel]})`}
          </Label>
          {percent !== undefined && <ProgressBar.Output className="font-bold tabular-nums" />}
          <ProgressBar.Track className="rounded-full bg-button-border">
            <ProgressBar.Fill className="rounded-full bg-primary" />
          </ProgressBar.Track>
        </ProgressBar>
      ) : state.status === "ready" ? (
        <>
          <p role="status" className="font-medium text-slate-600">{text.ready}</p>
          <Link to="/sound-clone" className="inline-flex rounded-lg border border-button-border px-3 py-2 font-semibold text-button-text hover:bg-button-muted focus-visible:outline-2 focus-visible:outline-offset-2">
            {labels.voices}
          </Link>
        </>
      ) : (
        <p role="status" className="font-medium text-slate-600">{text[state.status]}</p>
      )}
    </div>
  );
}
