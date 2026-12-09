import { Label, ProgressBar } from "@heroui/react";
import AppButton from "@/common/components/ui/button";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import { updateLabels } from "./appUpdateLabels";
import type { InstallProgress, UpdateStatus } from "./appUpdater";

export function AppUpdateProgress({ locale, progress }: { locale: UiLocale; progress: InstallProgress }) {
  const percent = progress.status === "downloading" ? progress.percent ?? undefined : undefined;
  return (
    <ProgressBar size="lg" value={percent} isIndeterminate={percent === undefined} className="gap-x-3 gap-y-2">
      <Label className="font-semibold">{updateLabels[locale][progress.status]}</Label>
      {percent !== undefined && <ProgressBar.Output className="font-bold tabular-nums" />}
      <ProgressBar.Track className="rounded-full bg-button-border">
        <ProgressBar.Fill className="rounded-full bg-primary" />
      </ProgressBar.Track>
    </ProgressBar>
  );
}

export default function AppUpdateSettings({ locale, update, blocked, onCheck, onInstall }: {
  locale: UiLocale;
  update: UpdateStatus;
  blocked?: boolean;
  onCheck: () => void;
  onInstall: () => void;
}) {
  const text = updateLabels[locale];
  const status = update.status;
  return (
    <section className="space-y-4 rounded-3xl border border-button-border bg-button-surface p-5 shadow-secondary sm:p-6">
      <h2 className="text-base font-bold">{text.title}</h2>
      {status === "available" ? (
        <>
          <div role="status" className="space-y-1">
            <p className="font-semibold">{update.version}{text.available}</p>
            {update.notes && <p className="text-sm whitespace-pre-wrap wrap-anywhere text-slate-600">{update.notes}</p>}
          </div>
          {blocked && <p role="status" className="text-sm text-slate-600">{text.blocked}</p>}
          <AppButton isDisabled={blocked} onPress={onInstall}>{text.install}</AppButton>
        </>
      ) : status === "downloading" || status === "installing" ? (
        <AppUpdateProgress locale={locale} progress={update} />
      ) : (
        <>
          {status !== "idle" && (
            <p role={status === "error" ? "alert" : "status"} className={status === "error" ? "text-sm text-red-700" : "text-sm text-slate-600"}>
              {text[status]}
            </p>
          )}
          {status !== "disabled" && <AppButton variant="secondary" isDisabled={status === "checking"} onPress={onCheck}>{text.check}</AppButton>}
        </>
      )}
    </section>
  );
}
