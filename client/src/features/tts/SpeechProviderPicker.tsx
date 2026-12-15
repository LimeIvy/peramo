import { getReleaseFeatures, releaseChannel as defaultReleaseChannel, type ReleaseChannel } from "@/app/releaseFeatures";
import RadioGroup from "@/common/components/ui/radio-group";
import { defineMessages, type UiLocale } from "@/common/stores/uiLocaleStore";
import type { TtsProvider } from "./ttsStore";

const labels = defineMessages({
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

export default function SpeechProviderPicker({ locale, provider, onProviderChange, releaseChannel = defaultReleaseChannel }: {
  locale: UiLocale;
  provider: TtsProvider;
  onProviderChange: (provider: TtsProvider) => void;
  releaseChannel?: ReleaseChannel;
}) {
  const text = labels[locale];
  const { cloudSpeech } = getReleaseFeatures(releaseChannel);
  return (
    <RadioGroup<TtsProvider>
      title={text.speechTitle}
      name="tts-provider"
      value={cloudSpeech ? provider : "zonos3"}
      onChange={onProviderChange}
      options={[
        ...(cloudSpeech ? [{ value: "cosyvoice" as const, title: text.cloudTitle, content: text.cloudContent }] : []),
        { value: "zonos3", title: text.localTitle, content: text.localContent },
      ]}
    />
  );
}
