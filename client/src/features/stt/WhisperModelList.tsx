import { Label, ProgressBar, Spinner } from "@heroui/react";
import { Check, Download } from "lucide-react";
import AppButton from "@/common/components/ui/button";
import { cn } from "@/common/lib/utils";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { sttMessages } from "./sttMessages";

export type WhisperModel = {
  id: string;
  name: string;
  downloaded: boolean;
  sizeBytes: number | null;
};

export type WhisperDownloadProgress = {
  modelId: string;
  downloadedBytes: number;
  totalBytes: number | null;
};

type WhisperModelListProps = {
  models: WhisperModel[];
  selectedModelId: string | null;
  progress?: WhisperDownloadProgress | null;
  isLoading?: boolean;
  error?: string | null;
  onDownload: (id: string) => void;
  onSelect: (id: string) => void;
  onReload: () => void;
};

function formatSize(bytes: number, formatNumber: Intl.NumberFormat) {
  if (bytes >= 1_000_000_000) return `${formatNumber.format(bytes / 1_000_000_000)} GB`;
  if (bytes >= 1_000_000) return `${Math.round(bytes / 1_000_000)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}

export default function WhisperModelList({
  models,
  selectedModelId,
  progress,
  isLoading,
  error,
  onDownload,
  onSelect,
  onReload,
}: WhisperModelListProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = sttMessages[locale];
  const formatNumber = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return (
    <section aria-label={labels.models} className="max-w-2xl space-y-4 p-4 text-button-text">
      <h2 className="text-xl font-black tracking-tight">{labels.models}</h2>

      {error && (
        <p role="alert" className="rounded-button border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 wrap-anywhere">
          {error}
        </p>
      )}
      {isLoading && <p role="status" className="text-sm text-slate-600">{labels.loading}</p>}
      {!isLoading && models.length === 0 && (
        <AppButton variant="secondary" onPress={onReload}>{labels.reload}</AppButton>
      )}

      {models.length > 0 && (
        <ul className="divide-y divide-button-border overflow-hidden rounded-3xl border border-button-border bg-button-surface shadow-secondary">
          {models.map((model) => {
            const isSelected = selectedModelId === model.id && model.downloaded;
            const transfer = progress?.modelId === model.id ? progress : null;
            const total = transfer?.totalBytes ?? 0;
            const percent = transfer && total > 0
              ? Math.min(100, Math.floor((transfer.downloadedBytes / total) * 100))
              : undefined;
            const isVerifying = percent === 100;

            return (
              <li
                key={model.id}
                aria-current={isSelected ? true : undefined}
                className="space-y-4 px-3 py-5 sm:px-6"
              >
                <div className="flex min-h-12 flex-wrap items-center gap-3 sm:gap-x-4">
                  <div className="flex min-w-0 flex-[1_1_9rem] items-center gap-2 sm:gap-4">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full",
                        isSelected
                          ? "bg-primary text-white shadow-[0_2px_0_var(--primary-shadow)]"
                          : "border border-button-border bg-button-muted",
                      )}
                    >
                      {isSelected && <Check size={16} strokeWidth={3} />}
                    </span>

                    <div className="min-w-0 space-y-1">
                      <h3 className="font-bold leading-snug wrap-break-word">{model.name}</h3>
                      {!model.downloaded && model.sizeBytes !== null && (
                        <p className="text-[13px] font-medium leading-5 tabular-nums">{labels.approximate} {formatSize(model.sizeBytes, formatNumber)}</p>
                      )}
                    </div>
                  </div>

                  {(!transfer || isVerifying) && (
                    <div
                      className="ml-auto flex min-w-36 shrink-0 items-center justify-center"
                      title={!model.downloaded && !transfer ? labels.download : undefined}
                    >
                      {isVerifying ? (
                        <p role="status" className="flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold">
                          <Spinner aria-hidden="true" size="sm" color="current" className="text-primary-shadow" />
                          {labels.verify}
                        </p>
                      ) : model.downloaded ? (
                        <AppButton
                          variant="secondary"
                          className={cn(
                            "min-w-36",
                            isSelected && "border-slate-200 bg-slate-100 disabled:opacity-100",
                          )}
                          aria-label={`${isSelected ? labels.selected : labels.select} · ${model.name}`}
                          isDisabled={isSelected}
                          onPress={() => onSelect(model.id)}
                        >
                          {isSelected ? labels.selected : labels.select}
                        </AppButton>
                      ) : (
                        <AppButton
                          variant={progress ? "secondary" : "primary"}
                          isIconOnly
                          className="size-12 min-w-12 p-0"
                          aria-label={`${labels.download} · ${model.name}`}
                          isDisabled={Boolean(progress)}
                          onPress={() => onDownload(model.id)}
                        >
                          <Download aria-hidden="true" size={21} strokeWidth={2.5} />
                        </AppButton>
                      )}
                    </div>
                  )}
                </div>

                {transfer && !isVerifying && (
                  <ProgressBar
                    size="lg"
                    value={percent}
                    isIndeterminate={percent === undefined}
                    className="gap-x-3 gap-y-2.5 rounded-button border border-slate-200 bg-button-muted px-3.5 py-3 sm:px-4"
                  >
                    <Label className="text-sm font-semibold text-button-text">
                      {labels.downloading}
                    </Label>
                    {percent !== undefined && (
                      <ProgressBar.Output className="text-sm font-bold tabular-nums text-button-text" />
                    )}
                    <ProgressBar.Track className="rounded-full bg-slate-200 shadow-[inset_0_1px_2px_#102a431a]">
                      <ProgressBar.Fill className="rounded-full bg-primary shadow-[inset_0_-2px_0_var(--primary-shadow)]" />
                    </ProgressBar.Track>
                  </ProgressBar>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
