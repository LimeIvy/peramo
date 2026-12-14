import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { ttsLabels } from "@/features/tts/ttsLabels";

export type VoiceError = string | { detail: string };

export default function VoiceErrorMessage({ error, summary }: { error: VoiceError; summary: string }) {
  const locale = useUiLocaleStore((state) => state.locale);
  return (
    <div className="text-sm text-red-700 wrap-anywhere">
      <p role="alert">{typeof error === "string" ? error : summary}</p>
      {typeof error !== "string" && (
        <details>
          <summary className="cursor-pointer">{ttsLabels[locale].details}</summary>
          {error.detail}
        </details>
      )}
    </div>
  );
}
