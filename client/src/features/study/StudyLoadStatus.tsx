import AppButton from "@/common/components/ui/button";

export type StudyLoadState = {
  message: string;
  onRetry?: () => void;
};

export function StudyLoadStatus({ message, onRetry }: StudyLoadState) {
  return (
    <div className="space-y-3 rounded-button border border-button-border bg-button-surface p-5">
      <p role={onRetry ? "alert" : "status"} className="text-sm">{message}</p>
      {onRetry && <AppButton variant="secondary" onPress={onRetry}>再試行</AppButton>}
    </div>
  );
}
