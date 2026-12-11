import { ListBox, Select } from "@heroui/react";
import { useId, type ReactNode } from "react";
import RadioGroup from "@/common/components/ui/radio-group";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import type { TtsProvider } from "@/features/tts/ttsStore";
import OutputSettings from "./OutputSettings";
import SettingsTabs, { type SettingsSection } from "./SettingsTabs";

const languages: { id: UiLocale; name: string }[] = [
  { id: "ja", name: "日本語" },
  { id: "en", name: "English" },
];

const labels = {
  ja: {
    settings: "設定",
    language: "表示言語",
    inputDevice: "入力デバイス",
    speechTitle: "読み上げモデル",
    cloudTitle: "クラウド · CosyVoice 3",
    cloudContent: "サーバー経由で読み上げます。PCの負荷を抑えられます。",
    localTitle: "ローカル · ZONOS3-Mini",
    localContent: "PC上で読み上げます。クラウドに音声データを送信しないため安全です。",
  },
  en: {
    settings: "Settings",
    language: "Display language",
    inputDevice: "Input device",
    speechTitle: "Speech model",
    cloudTitle: "Cloud · CosyVoice 3",
    cloudContent: "Generates speech through a server to reduce the load on your PC.",
    localTitle: "Local · ZONOS3-Mini",
    localContent: "Generates speech on your PC. ZONOS3 starts automatically and uses a registered voice profile.",
  },
};

const cardClass = "space-y-4 rounded-3xl border border-button-border bg-button-surface p-5 shadow-secondary sm:p-6";

type SettingsScreenProps = {
  locale: UiLocale;
  onLocaleChange: (locale: UiLocale) => void;
  provider: TtsProvider;
  onProviderChange: (provider: TtsProvider) => void;
  devices: ReactNode;
  outputs?: ReactNode;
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
  devices,
  outputs,
  transcription,
  generalExtras,
  speechExtras,
  defaultSelectedKey,
}: SettingsScreenProps) {
  const text = labels[locale];
  const languageLabelId = useId();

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
                  <h2 id={languageLabelId} className="text-base font-bold">{text.language}</h2>
                  <Select
                    aria-labelledby={languageLabelId}
                    selectedKey={locale}
                    onSelectionChange={(key) => {
                      const language = languages.find((item) => item.id === key);
                      if (language) onLocaleChange(language.id);
                    }}
                  >
                    <Select.Trigger className="w-45 max-w-full">
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox items={languages}>
                        {(language) => (
                          <ListBox.Item id={language.id} textValue={language.name}>
                            <span lang={language.id}>{language.name}</span>
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        )}
                      </ListBox>
                    </Select.Popover>
                  </Select>
                </section>
                {generalExtras}
              </div>
            ),
            devices: (
              <div className="space-y-4">
              <section className={cardClass}>
                <h2 className="text-base font-bold">{text.inputDevice}</h2>
                {devices}
              </section>
              {outputs ?? <OutputSettings locale={locale} />}
              </div>
            ),
            transcription,
            speech: (
              <div className="space-y-4">
                <div className="p-4">
                  <RadioGroup<TtsProvider>
                    title={text.speechTitle}
                    name="tts-provider"
                    value={provider}
                    onChange={onProviderChange}
                    options={[
                      { value: "cosyvoice", title: text.cloudTitle, content: text.cloudContent },
                      { value: "zonos3", title: text.localTitle, content: text.localContent },
                    ]}
                  />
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
