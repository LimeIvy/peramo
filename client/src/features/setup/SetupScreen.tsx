import { Label, ProgressBar, Spinner } from "@heroui/react";
import { Check } from "lucide-react";
import AppButton from "@/common/components/ui/button";
import { cn } from "@/common/lib/utils";
import UiLanguageSelect from "@/features/settings/UiLanguageSelect";
import { defineMessages, type UiLocale } from "@/common/stores/uiLocaleStore";
import { setupModels, type SetupModel, type SetupModels } from "./initialSetup";
import { getReleaseFeatures, releaseChannel as defaultReleaseChannel, type ReleaseChannel } from "@/app/releaseFeatures";
import SpeechProviderPicker from "@/features/tts/SpeechProviderPicker";
import type { TtsProvider } from "@/features/tts/ttsStore";

const text = defineMessages({
  title: [
    "初期セットアップ",
    "Initial setup",
    "初始设置",
    "초기 설정",
    "Ersteinrichtung",
    "Configuración inicial",
    "Configuration initiale",
    "Configurazione iniziale",
    "Первоначальная настройка",
  ],
  description: [
    "翻訳・文字起こし・ローカル読み上げに使うモデルを準備します。",
    "Prepare the models for translation, transcription and local speech.",
    "准备翻译、语音转写和本地语音合成所需的模型。",
    "번역, 받아쓰기, 로컬 읽어주기에 필요한 모델을 준비합니다.",
    "Die Modelle für Übersetzung, Transkription und lokale Sprachausgabe werden vorbereitet.",
    "Preparamos los modelos de traducción, transcripción y lectura local.",
    "Préparation des modèles de traduction, de transcription et de synthèse vocale locale.",
    "Preparazione dei modelli per traduzione, trascrizione e sintesi vocale locale.",
    "Подготовка моделей для перевода, расшифровки и локального синтеза речи.",
  ],
  whisper: ["文字起こし", "Transcription", "语音转写", "받아쓰기", "Transkription", "Transcripción", "Transcription", "Trascrizione", "Расшифровка"],
  translation: ["翻訳モデル", "Translation model", "翻译模型", "번역 모델", "Übersetzungsmodell", "Modelo de traducción", "Modèle de traduction", "Modello di traduzione", "Модель перевода"],
  zonos: ["ローカル読み上げ", "Local speech", "本地朗读", "로컬 읽어주기", "Lokale Sprachausgabe", "Lectura local", "Synthèse vocale locale", "Sintesi vocale locale", "Локальная озвучка"],
  installing: ["インストール中…", "Installing…", "正在安装…", "설치 중…", "Installation läuft…", "Instalando…", "Installation…", "Installazione…", "Установка…"],
  waiting: ["準備中…", "Preparing…", "准备中…", "준비 중…", "Vorbereitung…", "Preparando…", "Préparation…", "Preparazione…", "Подготовка…"],
  ready: ["完了", "Ready", "完成", "완료", "Bereit", "Listo", "Prêt", "Pronto", "Готово"],
  retry: ["再試行", "Retry", "重试", "다시 시도", "Erneut versuchen", "Reintentar", "Réessayer", "Riprova", "Повторить"],
  continue: ["会話を始める", "Start chatting", "开始对话", "대화 시작", "Gespräch starten", "Iniciar conversación", "Démarrer la conversation", "Inizia conversazione", "Начать разговор"],
  failed: [
    "モデルを準備できませんでした。もう一度お試しください。",
    "Could not prepare the model. Try again.",
    "无法准备模型，请重试。",
    "모델을 준비하지 못했습니다. 다시 시도하세요.",
    "Das Modell konnte nicht vorbereitet werden. Versuche es erneut.",
    "No se pudo preparar el modelo. Inténtalo de nuevo.",
    "Impossible de préparer le modèle. Réessayez.",
    "Impossibile preparare il modello. Riprova.",
    "Не удалось подготовить модель. Повторите попытку.",
  ],
  details: ["詳細", "Details", "详细信息", "세부 정보", "Details", "Detalles", "Détails", "Dettagli", "Подробности"],
});

const files = defineMessages({
  "zonos3-runtime": ["ランタイム", "Runtime", "运行环境", "런타임", "Laufzeitumgebung", "Entorno de ejecución", "Environnement d’exécution", "Ambiente di esecuzione", "Среда выполнения"],
  "zonos3-backbone-ptq.gguf": ["音声生成モデル", "Speech model", "语音生成模型", "음성 생성 모델", "Sprachmodell", "Modelo de voz", "Modèle vocal", "Modello vocale", "Модель синтеза речи"],
  "zonos3-zac-keep2.gguf": ["音声デコーダー", "Audio decoder", "音频解码器", "오디오 디코더", "Audiodecoder", "Decodificador de audio", "Décodeur audio", "Decodificatore audio", "Аудиодекодер"],
  "zonos3-spk-encoder.gguf": [
    "話者エンコーダー",
    "Speaker encoder",
    "说话人编码器",
    "화자 인코더",
    "Sprechercodierer",
    "Codificador de hablante",
    "Encodeur de locuteur",
    "Codificatore del parlante",
    "Кодировщик голоса",
  ],
});

const modelNames = { translation: "PLaMo 3 Translate 0.8B", whisper: "Whisper", zonos: "ZONOS3-Mini" };

type SetupScreenProps = {
  locale: UiLocale;
  version?: string;
  releaseChannel?: ReleaseChannel;
  provider?: TtsProvider;
  onProviderChange?: (provider: TtsProvider) => void;
  onLocaleChange?: (locale: UiLocale) => void;
  models: SetupModels;
  onRetry: (model: SetupModel) => void;
  onContinue: () => void;
};

export default function SetupScreen({
  locale, version, releaseChannel = defaultReleaseChannel, provider = "zonos3", onProviderChange,
  onLocaleChange, models, onRetry, onContinue,
}: SetupScreenProps) {
  const labels = text[locale];
  const ready = setupModels.every((model) => models[model].status === "ready");

  return (
    <main lang={locale} className="min-h-screen bg-button-muted px-4 py-8 text-button-text sm:p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-2xl font-black tracking-tight">{labels.title}</h1>
              {version && <span className="text-sm font-medium text-button-text/65">v{version}</span>}
            </div>
            {onLocaleChange && (
              <div className="space-y-1.5">
                <UiLanguageSelect locale={locale} onLocaleChange={onLocaleChange} labelType="appLanguage" showLabel />
              </div>
            )}
          </div>
          <p className="text-sm text-slate-600">{labels.description}</p>
        </header>

        <ul className="divide-y divide-button-border rounded-3xl border border-button-border bg-button-surface shadow-secondary">
          {setupModels.map((model) => {
            const state = models[model];
            const progress = state.status === "installing" ? state.progress : undefined;
            const fileLabel = progress ? Object.entries(files[locale]).find(([id]) => id === progress.modelId)?.[1] : undefined;
            const percent = progress?.totalBytes
              ? Math.min(100, Math.floor(progress.downloadedBytes / progress.totalBytes * 100))
              : undefined;

            return (
              <li key={model} className="space-y-4 px-4 py-5 sm:px-6">
                <div className="flex min-h-12 items-center gap-3 sm:gap-4">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full",
                      state.status === "ready"
                        ? "bg-primary text-white shadow-[0_2px_0_var(--primary-shadow)]"
                        : "border border-button-border bg-button-muted",
                    )}
                  >
                    {state.status === "ready" && <Check size={16} strokeWidth={3} />}
                    {state.status === "installing" && <Spinner size="sm" className="text-primary-shadow" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold">{modelNames[model]}</h2>
                    <p className="text-sm text-slate-600">{labels[model]}</p>
                  </div>
                  {state.status === "ready" && <p role="status" className="shrink-0 text-sm font-semibold">{labels.ready}</p>}
                  {state.status === "waiting" && <p role="status" className="shrink-0 text-sm">{labels.waiting}</p>}
                </div>

                {state.status === "installing" && (
                  <ProgressBar size="lg" value={percent} isIndeterminate={percent === undefined} className="gap-x-3 gap-y-2">
                    <Label className="text-sm font-semibold text-button-text">
                      <span className="sr-only">{modelNames[model]} </span>
                      {labels.installing}{fileLabel && ` (${fileLabel})`}
                    </Label>
                    {percent !== undefined && <ProgressBar.Output className="text-sm font-bold tabular-nums" />}
                    <ProgressBar.Track className="rounded-full bg-button-border">
                      <ProgressBar.Fill className="rounded-full bg-primary" />
                    </ProgressBar.Track>
                  </ProgressBar>
                )}

                {state.status === "error" && (
                  <div className="space-y-3">
                    <p role="alert" className="text-sm wrap-anywhere text-red-700">{labels.failed}</p>
                    {state.message && (
                      <details className="text-sm wrap-anywhere">
                        <summary className="cursor-pointer">{labels.details}</summary>
                        {state.message}
                      </details>
                    )}
                    <AppButton variant="secondary" onPress={() => onRetry(model)}>{labels.retry}</AppButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {getReleaseFeatures(releaseChannel).cloudSpeech && onProviderChange && (
          <SpeechProviderPicker
            locale={locale}
            provider={provider}
            onProviderChange={onProviderChange}
            releaseChannel={releaseChannel}
          />
        )}

        <div className="flex justify-end">
          <AppButton isDisabled={!ready} onPress={onContinue}>{labels.continue}</AppButton>
        </div>
      </div>
    </main>
  );
}
