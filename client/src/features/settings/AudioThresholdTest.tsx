import { invoke, isTauri } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import AppButton from "@/common/components/ui/button";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import { speechThresholds, useConversationAudioSettings } from "@/features/stt/conversationAudioSettings";
import { selectSpeechOutput, suppressOtherCapture } from "@/features/tts/speechOutputs";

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
  const ja = locale === "ja";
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

  const thresholdLabel = `${ja ? "閾値" : "Threshold"} ${threshold} dBFS`;
  const levelLabel = level === null || level <= METER_MIN ? "—" : `${level.toFixed(1)} dBFS`;
  const testLabel = testing ? (ja ? "停止" : "Stop")
    : source === "mic" ? (ja ? "マイクテスト" : "Test microphone")
      : (ja ? "スピーカーテスト" : "Test speaker");

  return (
    <div className="space-y-3 pt-2 text-sm">
      <label className="flex w-fit items-center gap-2">
        {ja ? "検出閾値" : "Detection threshold"}
        <select
          aria-label={ja ? `${label}の検出閾値` : `${label} detection threshold`}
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
          className="min-h-9 w-36 px-3 text-sm"
          isDisabled={!isTauri() || (source === "output" && deviceId !== "default" && !outputLabel)}
          onPress={() => void test()}
        >
          {testLabel}
        </AppButton>
        <div className="min-w-32 flex-1">
          <div className="mb-1 flex justify-between gap-2 text-xs text-button-text">
            <span>{thresholdLabel}</span>
            <span className="tabular-nums">{levelLabel}</span>
          </div>
          <div
            role="meter"
            aria-label={ja ? `${label}の音量` : `${label} level`}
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
          {ja ? "選択中のスピーカーでテスト音を鳴らします。縦線は閾値です。" : "Plays test audio on the selected speaker. The vertical line marks the threshold."}
        </p>
      )}
      {error && <p role="alert" className="wrap-anywhere text-red-700">{error}</p>}
    </div>
  );
}
