import { invoke, isTauri } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { getSpeechLanguage, type SpeechLanguageCode } from "@/common/data/speechLanguages";
import { useTranslationStore } from "@/features/translation/translationStore";
import { getMonitorOutput } from "@/features/tts/speechOutputs";
import { useWhisperModelSelection } from "./whisperModelStore";
import { useConversationAudioSettings } from "./conversationAudioSettings";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { sttMessages } from "./sttMessages";

type OutputTranscript = { text: string; overflow: boolean };

// Route changes may overlap with opening a WASAPI stream.
let captureLifecycle = Promise.resolve();

function queueCaptureChange(change: () => Promise<void>) {
  const next = captureLifecycle.then(change);
  captureLifecycle = next.catch(() => {});
  return next;
}

export function useOtherAudioCapture(sourceLanguage: SpeechLanguageCode, targetLanguage: SpeechLanguageCode, captureEnabled: boolean) {
  const enabled = isTauri() && captureEnabled;
  const device = getMonitorOutput();
  const modelId = useWhisperModelSelection((state) => state.selectedModelId);
  const thresholdDb = useConversationAudioSettings((state) => state.outputThresholdDb);
  const locale = useUiLocaleStore((state) => state.locale);
  const [issue, setIssue] = useState<{ key: "overflow" | "deviceMissing" | "captureFailed"; detail?: string } | null>(null);
  const [deviceRevision, setDeviceRevision] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const refresh = () => setDeviceRevision((revision) => revision + 1);
    navigator.mediaDevices?.addEventListener("devicechange", refresh);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", refresh);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const sessionId = crypto.randomUUID();
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => queueCaptureChange(() => invoke("stop_output_capture", { sessionId })).catch(console.error);

    async function poll() {
      try {
        const result = await invoke<OutputTranscript | null>("transcribe_output_capture", {
          sessionId,
          language: getSpeechLanguage(sourceLanguage).whisper,
        });
        if (!active) return;
        if (result?.text.trim()) {
          useTranslationStore.getState().addSegment(result.text, "other", { sourceLanguage, targetLanguage });
        }
        if (result?.overflow) setIssue({ key: "overflow" });
        timer = setTimeout(() => void poll(), 250);
      } catch (error) {
        if (active) setIssue({ key: "captureFailed", detail: String(error) });
        void stop();
      }
    }

    async function start() {
      try {
        let label: string | null = null;
        if (device !== "default") {
          const devices = await navigator.mediaDevices.enumerateDevices();
          label = devices.find((item) => item.kind === "audiooutput" && item.deviceId === device)?.label ?? null;
          if (!label) {
            if (active) setIssue({ key: "deviceMissing" });
            return;
          }
        }
        await queueCaptureChange(async () => {
          if (active) await invoke("start_output_capture", { sessionId, label, modelId, thresholdDb });
        });
        if (!active) return;
        setIssue(null);
        void poll();
      } catch (error) {
        if (active) setIssue({ key: "captureFailed", detail: String(error) });
      }
    }

    void start();
    return () => {
      active = false;
      clearTimeout(timer);
      void stop();
    };
  }, [device, deviceRevision, enabled, modelId, sourceLanguage, targetLanguage, thresholdDb]);

  const notice = issue && [sttMessages[locale][issue.key], issue.detail].filter(Boolean).join(" ");
  return { enabled, notice };
}
