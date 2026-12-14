import { Settings } from "lucide-react";
import { Link } from "react-router-dom";
import AppButton from "@/common/components/ui/button";
import AppModal from "@/common/components/ui/modal";
import AppSwitch from "@/common/components/ui/switch";
import { defineMessages, useUiLocaleStore } from "@/common/stores/uiLocaleStore";

const labels = defineMessages({
  title: [
    "会話設定",
    "Conversation settings",
    "对话设置",
    "대화 설정",
    "Gesprächseinstellungen",
    "Ajustes de conversación",
    "Réglages de conversation",
    "Impostazioni conversazione",
    "Настройки разговора",
  ],
  close: ["閉じる", "Close", "关闭", "닫기", "Schließen", "Cerrar", "Fermer", "Chiudi", "Закрыть"],
  outputPrefix: ["設定の「", "Uses the ", "使用设备设置中的“", "장치 설정에서 선택한 ", "Verwendet das ", "Se utiliza el ", "Utilise le ", "Viene usato il ", "Используется "],
  outputDevice: ["出力デバイス", "output device", "输出设备", "출력 장치", "Ausgabegerät", "dispositivo de salida", "périphérique de sortie", "dispositivo di uscita", "устройство вывода"],
  outputSuffix: [
    "」を使います。",
    " selected for the other person's audio in device settings.",
    "”。",
    "를 사용합니다.",
    " aus den Geräteeinstellungen.",
    " seleccionado en los ajustes de dispositivos.",
    " choisi dans les réglages des appareils.",
    " selezionato nelle impostazioni dei dispositivi.",
    " из настроек устройств.",
  ],
  capture: [
    "相手の音声を翻訳する",
    "Transcribe and translate audio from this device",
    "翻译对方的语音",
    "상대방 음성 번역하기",
    "Sprache des Gegenübers übersetzen",
    "Traducir la voz de la otra persona",
    "Traduire la voix de l’interlocuteur",
    "Traduci la voce dell’interlocutore",
    "Переводить речь собеседника",
  ],
  listen: [
    "自分の翻訳音声を聞く",
    "Also play my translated speech on this device",
    "同时播放我的翻译语音",
    "내 번역 음성도 듣기",
    "Meine Übersetzung ebenfalls abspielen",
    "Escuchar también mi voz traducida",
    "Écouter aussi la traduction de mes paroles",
    "Ascolta anche la traduzione della mia voce",
    "Слушать перевод своей речи",
  ],
});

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
