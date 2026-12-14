import { Label, ProgressBar, Spinner } from "@heroui/react";
import { Check } from "lucide-react";
import AppButton from "@/common/components/ui/button";
import { cn } from "@/common/lib/utils";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import { setupModels, type SetupModel, type SetupModels } from "./initialSetup";

const text = {
  ja: {
    title: "初期セットアップ",
    description: "翻訳、文字おこし、ローカル読み上げに使うモデルを準備します。",
    translation: "翻訳モデル",
    whisper: "文字おこし",
    zonos: "ローカル読み上げ",
    installing: "インストール中…",
    waiting: "準備中…",
    ready: "完了",
    retry: "再試行",
    continue: "会話を始める",
    files: {
      "zonos3-runtime": "ランタイム",
      "zonos3-backbone-ptq.gguf": "音声生成モデル",
      "zonos3-zac-keep2.gguf": "音声デコーダー",
      "zonos3-spk-encoder.gguf": "話者エンコーダー",
    },
  },
  en: {
    title: "Initial setup",
    description: "Prepare the models for translation, transcription and local speech.",
    translation: "Translation model",
    whisper: "Transcription",
    zonos: "Local speech",
    installing: "Installing…",
    waiting: "Preparing…",
    ready: "Ready",
    retry: "Retry",
    continue: "Start chatting",
    files: {
      "zonos3-runtime": "Runtime",
      "zonos3-backbone-ptq.gguf": "Speech model",
      "zonos3-zac-keep2.gguf": "Audio decoder",
      "zonos3-spk-encoder.gguf": "Speaker encoder",
    },
  },
};

const modelNames = { translation: "PLaMo 3 Translate 0.8B", whisper: "Whisper", zonos: "ZONOS3-Mini" };

type SetupScreenProps = {
  locale: UiLocale;
  models: SetupModels;
  onRetry: (model: SetupModel) => void;
  onContinue: () => void;
};

export default function SetupScreen({ locale, models, onRetry, onContinue }: SetupScreenProps) {
  const labels = text[locale];
  const ready = setupModels.every((model) => models[model].status === "ready");

  return (
    <main lang={locale} className="min-h-screen bg-button-muted px-4 py-8 text-button-text sm:p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-black tracking-tight">{labels.title}</h1>
          <p className="text-sm text-slate-600">{labels.description}</p>
        </header>

        <ul className="divide-y divide-button-border rounded-3xl border border-button-border bg-button-surface shadow-secondary">
          {setupModels.map((model) => {
            const state = models[model];
            const progress = state.status === "installing" ? state.progress : undefined;
            const fileLabel = progress ? Object.entries(labels.files).find(([id]) => id === progress.modelId)?.[1] : undefined;
            const percent = progress?.totalBytes
              ? Math.min(100, Math.floor(progress.downloadedBytes / progress.totalBytes * 100))
              : undefined;

            return (
              <li key={model} className="space-y-4 px-4 py-5 sm:px-6">
                <div className="flex min-h-12 items-center gap-3 sm:gap-4">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full",
                      state.status === "ready"
                        ? "bg-primary text-white shadow-[0_2px_0_var(--primary-shadow)]"
                        : "border border-button-border bg-button-muted",
                    )}
                  >
                    {state.status === "ready" && <Check size={16} strokeWidth={3} />}
                    {state.status === "installing" && <Spinner size="sm" className="text-primary-shadow" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold">{modelNames[model]}</h2>
                    <p className="text-sm text-slate-600">{labels[model]}</p>
                  </div>
                  {state.status === "ready" && <p role="status" className="shrink-0 text-sm font-semibold">{labels.ready}</p>}
                  {state.status === "waiting" && <p role="status" className="shrink-0 text-sm">{labels.waiting}</p>}
                </div>

                {state.status === "installing" && (
                  <ProgressBar size="lg" value={percent} isIndeterminate={percent === undefined} className="gap-x-3 gap-y-2">
                    <Label className="text-sm font-semibold text-button-text">
                      <span className="sr-only">{modelNames[model]} </span>
                      {labels.installing}{fileLabel && `（${fileLabel}）`}
                    </Label>
                    {percent !== undefined && <ProgressBar.Output className="text-sm font-bold tabular-nums" />}
                    <ProgressBar.Track className="rounded-full bg-button-border">
                      <ProgressBar.Fill className="rounded-full bg-primary" />
                    </ProgressBar.Track>
                  </ProgressBar>
                )}

                {state.status === "error" && (
                  <div className="space-y-3">
                    <p role="alert" className="text-sm wrap-anywhere text-red-700">{state.message}</p>
                    <AppButton variant="secondary" onPress={() => onRetry(model)}>{labels.retry}</AppButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex justify-end">
          <AppButton isDisabled={!ready} onPress={onContinue}>{labels.continue}</AppButton>
        </div>
      </div>
    </main>
  );
}
