import type { ReactNode } from "react";
import type { ReleaseChannel } from "@/app/releaseFeatures";
import SpeechProviderPicker from "@/features/tts/SpeechProviderPicker";
import { defineMessages, type UiLocale } from "@/common/stores/uiLocaleStore";
import type { TtsProvider } from "@/features/tts/ttsStore";
import OutputSettings, { type OutputDevice } from "./OutputSettings";
import SettingsTabs, { type SettingsSection } from "./SettingsTabs";
import UiLanguageSelect from "./UiLanguageSelect";

const labels = defineMessages({
  settings: ["設定", "Settings", "设置", "설정", "Einstellungen", "Ajustes", "Réglages", "Impostazioni", "Настройки"],
});

const cardClass = "space-y-4 rounded-3xl border border-button-border bg-button-surface p-5 shadow-secondary sm:p-6";

type SettingsScreenProps = {
  locale: UiLocale;
  onLocaleChange: (locale: UiLocale) => void;
  provider: TtsProvider;
  releaseChannel?: ReleaseChannel;
  onProviderChange: (provider: TtsProvider) => void;
  microphone: ReactNode;
  sampleOutputDevices?: OutputDevice[];
  transcription: ReactNode;
  generalExtras?: ReactNode;
  speechExtras?: ReactNode;
  defaultSelectedKey?: SettingsSection;
};

export default function SettingsScreen({
  locale,
  onLocaleChange,
  provider,
  onProviderChange,
  releaseChannel,
  microphone,
  sampleOutputDevices,
  transcription,
  generalExtras,
  speechExtras,
  defaultSelectedKey,
}: SettingsScreenProps) {
  const text = labels[locale];

  return (
    <div lang={locale} className="min-h-full bg-button-muted p-4 text-button-text sm:p-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <h1 className="text-2xl font-black">{text.settings}</h1>
        <SettingsTabs
          locale={locale}
          defaultSelectedKey={defaultSelectedKey}
          panels={{
            general: (
              <div className="space-y-4">
                <section className={cardClass}>
                  <UiLanguageSelect locale={locale} onLocaleChange={onLocaleChange} showLabel />
                </section>
                {generalExtras}
              </div>
            ),
            devices: (
              <OutputSettings locale={locale} microphone={microphone} sampleDevices={sampleOutputDevices} />
            ),
            transcription,
            speech: (
              <div className="space-y-4">
                <div className="p-4">
                  <SpeechProviderPicker locale={locale} provider={provider} onProviderChange={onProviderChange} releaseChannel={releaseChannel} />
                </div>
                {speechExtras}
              </div>
            ),
          }}
        />
      </div>
    </div>
  );
}
