import { Settings } from "lucide-react";
import { Link } from "react-router-dom";
import AppButton from "@/common/components/ui/button";
import AppModal from "@/common/components/ui/modal";
import AppSwitch from "@/common/components/ui/switch";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";

const labels = {
  ja: {
    title: "会話設定",
    close: "閉じる",
    outputPrefix: "設定の「",
    outputDevice: "出力デバイス",
    outputSuffix: "」を使います。",
    capture: "相手の音声を翻訳する",
    listen: "自分の翻訳音声を聞く",
  },
  en: {
    title: "Conversation settings",
    close: "Close",
    outputPrefix: "Uses the ",
    outputDevice: "output device",
    outputSuffix: " selected for the other person's audio in device settings.",
    capture: "Transcribe and translate audio from this device",
    listen: "Also play my translated speech on this device",
  },
};

type ConversationSettingsProps = {
  captureEnabled: boolean;
  monitorEnabled: boolean;
  onCaptureChange: (enabled: boolean) => void;
  onMonitorChange: (enabled: boolean) => void;
};

export default function ConversationSettings({
  captureEnabled, monitorEnabled, onCaptureChange, onMonitorChange,
}: ConversationSettingsProps) {
  const t = labels[useUiLocaleStore((state) => state.locale)];

  return (
    <AppModal
      title={t.title}
      closeLabel={t.close}
      size="sm"
      trigger={(
        <AppButton
          isIconOnly
          variant="secondary"
          aria-label={t.title}
          className="size-10 min-h-10 min-w-10 px-0"
        >
          <Settings aria-hidden="true" className="size-5" />
        </AppButton>
      )}
    >
      <p className="text-sm leading-relaxed text-muted-foreground">
        {t.outputPrefix}
        <Link
          to="/settings/devices"
          className="rounded-sm font-semibold text-[#168B73] underline underline-offset-2 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-shadow"
        >
          {t.outputDevice}
        </Link>
        {t.outputSuffix}
      </p>
      <div className="divide-y divide-button-border">
        <AppSwitch isSelected={captureEnabled} onChange={onCaptureChange}>{t.capture}</AppSwitch>
        <AppSwitch isSelected={monitorEnabled} onChange={onMonitorChange}>{t.listen}</AppSwitch>
      </div>
    </AppModal>
  );
}
