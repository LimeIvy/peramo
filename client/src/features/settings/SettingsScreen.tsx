import type { ReactNode } from "react";
import { releaseFeatures } from "@/app/releaseFeatures";
import RadioGroup from "@/common/components/ui/radio-group";
import { defineMessages, type UiLocale } from "@/common/stores/uiLocaleStore";
import type { TtsProvider } from "@/features/tts/ttsStore";
import OutputSettings, { type OutputDevice } from "./OutputSettings";
import SettingsTabs, { type SettingsSection } from "./SettingsTabs";
import UiLanguageSelect from "./UiLanguageSelect";

const labels = defineMessages({
  settings: ["設定", "Settings", "设置", "설정", "Einstellungen", "Ajustes", "Réglages", "Impostazioni", "Настройки"],
  speechTitle: ["読み上げモデル", "Speech model", "语音合成模型", "음성 합성 모델", "Sprachsynthesemodell", "Modelo de voz", "Modèle vocal", "Modello vocale", "Модель синтеза речи"],
  cloudTitle: [
    "クラウド · CosyVoice 3",
    "Cloud · CosyVoice 3",
    "云端 · CosyVoice 3",
    "클라우드 · CosyVoice 3",
    "Cloud · CosyVoice 3",
    "Nube · CosyVoice 3",
    "Cloud · CosyVoice 3",
    "Cloud · CosyVoice 3",
    "Облако · CosyVoice 3",
  ],
  cloudContent: [
    "サーバー経由で読み上げます。PCの負荷を抑えられます。",
    "Generates speech through a server to reduce the load on your PC.",
    "通过服务器生成语音，减轻电脑负担。",
    "서버에서 음성을 생성하여 PC 부하를 줄입니다.",
    "Die Sprache wird auf einem Server erzeugt, um deinen PC zu entlasten.",
    "Genera la voz en un servidor para reducir la carga del equipo.",
    "La voix est générée sur un serveur pour alléger la charge de votre ordinateur.",
    "Genera la voce su un server per ridurre il carico sul PC.",
    "Речь генерируется на сервере, снижая нагрузку на компьютер.",
  ],
  localTitle: [
    "ローカル · ZONOS3-Mini",
    "Local · ZONOS3-Mini",
    "本地 · ZONOS3-Mini",
    "로컬 · ZONOS3-Mini",
    "Lokal · ZONOS3-Mini",
    "Local · ZONOS3-Mini",
    "Local · ZONOS3-Mini",
    "Locale · ZONOS3-Mini",
    "На устройстве · ZONOS3-Mini",
  ],
  localContent: [
    "登録した音声プロフィールを使ってPC上で読み上げます。音声データをクラウドに送信しません。",
    "Generates speech on your PC using a registered voice profile. Audio stays on your device.",
    "使用已注册的声音配置在本机生成语音，音频不会上传到云端。",
    "등록한 음성 프로필로 PC에서 음성을 생성합니다. 오디오는 클라우드로 전송되지 않습니다.",
    "Die Sprache wird mit einem registrierten Stimmprofil auf deinem PC erzeugt. Audiodaten bleiben auf dem Gerät.",
    "Genera la voz en tu equipo con un perfil registrado. El audio no se envía a la nube.",
    "La voix est générée sur votre ordinateur avec un profil enregistré. L’audio reste sur votre appareil.",
    "Genera la voce sul PC con un profilo registrato. L’audio non viene inviato al cloud.",
    "Речь генерируется на компьютере с помощью сохранённого голосового профиля. Аудио не отправляется в облако.",
  ],
});

const cardClass = "space-y-4 rounded-3xl border border-button-border bg-button-surface p-5 shadow-secondary sm:p-6";

type SettingsScreenProps = {
  locale: UiLocale;
  onLocaleChange: (locale: UiLocale) => void;
  provider: TtsProvider;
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
                  <RadioGroup<TtsProvider>
                    title={text.speechTitle}
                    name="tts-provider"
                    value={provider}
                    onChange={onProviderChange}
                    options={[
                      ...(releaseFeatures.cloudSpeech ? [{ value: "cosyvoice" as const, title: text.cloudTitle, content: text.cloudContent }] : []),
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
