import { invoke, isTauri } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import AppButton from "@/common/components/ui/button";
import { defineMessages, type UiLocale } from "@/common/stores/uiLocaleStore";
import { speechThresholds, useConversationAudioSettings } from "@/features/stt/conversationAudioSettings";
import { selectSpeechOutput, suppressOtherCapture } from "@/features/tts/speechOutputs";

const labels = defineMessages({
  threshold: ["閾値", "Threshold", "阈值", "기준값", "Schwelle", "Umbral", "Seuil", "Soglia", "Порог"],
  detection: ["検出閾値", "Detection threshold", "检测阈值", "감지 기준값", "Erkennungsschwelle", "Umbral de detección", "Seuil de détection", "Soglia di rilevamento", "Порог обнаружения"],
  level: ["音量", "Level", "音量", "음량", "Pegel", "Nivel", "Niveau", "Livello", "Уровень"],
  stop: ["停止", "Stop", "停止", "중지", "Stopp", "Detener", "Arrêter", "Interrompi", "Стоп"],
  testMic: ["マイクテスト", "Test microphone", "测试麦克风", "마이크 테스트", "Mikrofon testen", "Probar micrófono", "Tester le micro", "Prova microfono", "Проверить микрофон"],
  testSpeaker: ["スピーカーテスト", "Test speaker", "测试扬声器", "스피커 테스트", "Lautsprecher testen", "Probar altavoz", "Tester le haut-parleur", "Prova altoparlante", "Проверить динамики"],
  help: [
    "選択中のスピーカーでテスト音を鳴らします。縦線は閾値です。",
    "Plays test audio on the selected speaker. The vertical line marks the threshold.",
    "通过所选扬声器播放测试音。竖线表示阈值。",
    "선택한 스피커에서 테스트 소리를 재생합니다. 세로선은 기준값입니다.",
    "Der ausgewählte Lautsprecher spielt einen Testton ab. Die senkrechte Linie zeigt die Schwelle.",
    "Se reproducirá un sonido de prueba en el altavoz seleccionado. La línea vertical indica el umbral.",
    "Un son de test sera joué sur le haut-parleur sélectionné. Le trait vertical indique le seuil.",
    "Riproduce un suono di prova sull’altoparlante selezionato. La linea verticale indica la soglia.",
    "На выбранных динамиках прозвучит тестовый сигнал. Вертикальная линия обозначает порог.",
  ],
  testError: [
    "音声テストに失敗しました。",
    "Audio test failed.",
    "音频测试失败。",
    "오디오 테스트에 실패했습니다.",
    "Audiotest fehlgeschlagen.",
    "Error en la prueba de audio.",
    "Échec du test audio.",
    "Test audio non riuscito.",
    "Не удалось проверить звук.",
  ],
});

const METER_MIN = -70;
const BAR_COUNT = 32;

function meterPosition(db: number) {
  return Math.min(1, Math.max(0, (db - METER_MIN) / -METER_MIN));
}

type Props = {
  locale: UiLocale;
  label: string;
  source: "mic" | "output";
  deviceId: string;
  outputLabel?: string;
};

export default function AudioThresholdTest({ locale, label, source, deviceId, outputLabel }: Props) {
  const t = labels[locale];
  const key = source === "mic" ? "micThresholdDb" : "outputThresholdDb";
  const threshold = useConversationAudioSettings((state) => state[key]);
  const setThreshold = useConversationAudioSettings((state) => state.setThreshold);
  const active = useRef<AbortController | null>(null);
  const [testing, setTesting] = useState(false);
  const [level, setLevel] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => () => {
    const test = active.current;
    active.current = null;
    test?.abort();
  }, []);

  async function test() {
    if (active.current) {
      active.current.abort();
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const sessionId = crypto.randomUUID();
    active.current = controller;
    setTesting(true);
    setError("");
    let started = false;
    let releasePlayback: (() => void) | undefined;
    let playback: HTMLAudioElement | undefined;
    try {
      await invoke(`start_${source}_meter`, source === "mic"
        ? { sessionId, deviceId: deviceId || null }
        : { sessionId, label: outputLabel ?? null });
      started = true;
      signal.throwIfAborted();

      if (source === "output") {
        const audio = new Audio(`${import.meta.env.BASE_URL}speaker-test.wav`);
        playback = audio;
        signal.addEventListener("abort", () => audio.pause(), { once: true });
        audio.onended = () => controller.abort();
        await selectSpeechOutput(audio, deviceId);
        releasePlayback = await suppressOtherCapture(signal);
        await audio.play();
      }

      while (!signal.aborted) {
        const rms = await invoke<number>(`get_${source}_meter`, { sessionId });
        if (signal.aborted) break;
        setLevel(rms > 0 ? Math.max(METER_MIN, 20 * Math.log10(rms)) : METER_MIN);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    } catch (cause) {
      if (!signal.aborted) setError(String(cause));
    } finally {
      playback?.pause();
      releasePlayback?.();
      if (started) {
        try {
          await invoke(`stop_${source}_meter`, { sessionId });
        } catch (cause) {
          if (active.current === controller) setError(String(cause));
        }
      }
      if (active.current === controller) {
        active.current = null;
        setTesting(false);
        setLevel(null);
      }
    }
  }

  const thresholdLabel = `${t.threshold} ${threshold} dBFS`;
  const levelLabel = level === null || level <= METER_MIN ? "—" : `${level.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} dBFS`;
  const testLabel = testing ? t.stop : source === "mic" ? t.testMic : t.testSpeaker;

  return (
    <div className="space-y-3 pt-2 text-sm">
      <label className="flex w-fit items-center gap-2">
        {t.detection}
        <select
          aria-label={`${label} · ${t.detection}`}
          className="rounded-button border border-button-border bg-button-surface px-2 py-1.5"
          value={threshold}
          onChange={(event) => setThreshold(key, Number(event.target.value))}
        >
          {speechThresholds.map((db) => <option key={db} value={db}>{db} dBFS</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-button border border-button-border bg-button-muted px-3 py-2">
        <AppButton
          variant="secondary"
          className="min-h-9 min-w-36 max-w-full whitespace-normal px-3 text-sm"
          isDisabled={!isTauri() || (source === "output" && deviceId !== "default" && !outputLabel)}
          onPress={() => void test()}
        >
          {testLabel}
        </AppButton>
        <div className="min-w-40 flex-1">
          <div className="mb-1 flex justify-between gap-2 text-xs text-button-text">
            <span>{thresholdLabel}</span>
            <span className="tabular-nums">{levelLabel}</span>
          </div>
          <div
            role="meter"
            aria-label={`${label} · ${t.level}`}
            aria-valuemin={METER_MIN}
            aria-valuemax={0}
            aria-valuenow={level ?? METER_MIN}
            aria-valuetext={`${levelLabel} · ${thresholdLabel}`}
            className="relative flex h-4 gap-0.5"
          >
            {Array.from({ length: BAR_COUNT }, (_, index) => (
              <span
                aria-hidden="true"
                key={index}
                className={`flex-1 rounded-sm transition-colors duration-75 motion-reduce:transition-none ${
                  (index + 0.5) / BAR_COUNT <= meterPosition(level ?? METER_MIN)
                    ? "bg-primary"
                    : "bg-button-border"
                }`}
              />
            ))}
            <span
              aria-hidden="true"
              className="absolute -inset-y-0.5 w-0.5 -translate-x-1/2 rounded-full bg-button-text"
              style={{ left: `${meterPosition(threshold) * 100}%` }}
            />
          </div>
        </div>
      </div>
      {source === "output" && (
        <p className="text-neutral-600">
          {t.help}
        </p>
      )}
      {error && <p role="alert" className="wrap-anywhere text-red-700">{t.testError} {error}</p>}
    </div>
  );
}
