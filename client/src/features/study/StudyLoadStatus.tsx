import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { studyMessages } from "./studyMessages";
import AppButton from "@/common/components/ui/button";

export type StudyLoadState = {
  message: string;
  onRetry?: () => void;
};

export function StudyLoadStatus({ message, onRetry }: StudyLoadState) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = studyMessages[locale];
  return (
    <div className="space-y-3 rounded-button border border-button-border bg-button-surface p-5">
      <p role={onRetry ? "alert" : "status"} className="text-sm">{message}</p>
      {onRetry && <AppButton variant="secondary" onPress={onRetry}>{labels.retry}</AppButton>}
    </div>
  );
}
