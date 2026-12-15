import VoiceErrorMessage, { type VoiceError } from "./VoiceError";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { voiceLabels } from "./voiceLabels";
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import MicSelect, { type AudioInputDevice } from "@/common/components/MicSelect";
import LanguageSelect from "@/common/components/LanguageSelect";
import { useLanguageStore } from "@/features/translation/languageStore";
import AppButton from "@/common/components/ui/button";
import { useMicStore } from "@/features/stt/micStore";
import type { WhisperModel } from "@/features/stt/WhisperModelList";
import { useWhisperModelSelection } from "@/features/stt/whisperModelStore";
import { useTtsStore } from "@/features/tts/ttsStore";
import { prepareVoiceRegistration, selectRegistrationMicrophone } from "./prepareVoiceRegistration";
import { cancelVoiceCapture, getVoiceCaptureStatus, startVoiceCapture } from "./voiceCapture";

export type VoiceRegistrationSetup = Awaited<ReturnType<typeof prepareVoiceRegistration>>;

export default function VoiceRegistrationPreparation({
  onStart,
}: { onStart: (setup: VoiceRegistrationSetup) => void }) {
  const locale = useUiLocaleStore((state) => state.locale);
  const text = voiceLabels[locale];
  const deviceId = useMicStore((state) => state.micDeviceId);
  const setDeviceId = useMicStore((state) => state.setMicDeviceId);
  const provider = useTtsStore((state) => state.provider);
  const modelId = useWhisperModelSelection((state) => state.selectedModelId);
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [language, setLanguage] = useState(() => useLanguageStore.getState().sourceLanguage);
  const [models, setModels] = useState<WhisperModel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<VoiceError | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [level, setLevel] = useState(0);
  const [testResult, setTestResult] = useState<string | null>(null);
  const testId = useRef<string | null>(null);
  const microphone = selectRegistrationMicrophone(devices, deviceId);
  const model = models.find((item) => item.id === modelId && item.downloaded);

  useEffect(() => {
    let active = true;
    void Promise.all([
      invoke<AudioInputDevice[]>("list_input_devices"),
      invoke<WhisperModel[]>("list_whisper_models"),
    ]).then(([devices, models]) => {
      if (!active) return;
      setDevices(devices);
      setModels(models);
    }).catch((cause: unknown) => {
      if (active) setError({ detail: String(cause) });
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => () => {
    const id = testId.current;
    testId.current = null;
    if (id) void cancelVoiceCapture(id).catch(() => {});
  }, []);

  async function testMicrophone() {
    if (!microphone || testId.current) return;
    setError(null);
    setTestResult(null);
    setLevel(0);
    if (useMicStore.getState().recordingStatus !== "idle") {
      setError(text.wait);
      return;
    }

    const id = crypto.randomUUID();
    testId.current = id;
    setIsTesting(true);
    try {
      await startVoiceCapture(id, microphone.id);
      const end = performance.now() + 4_000;
      let heardInput = false;
      while (testId.current === id && performance.now() < end) {
        const status = await getVoiceCaptureStatus(id);
        if (testId.current !== id) return;
        heardInput ||= status.level >= 0.012;
        setLevel(Math.min(100, Math.round(status.level * 700)));
        if (status.expired) break;
        await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
      }
      if (testId.current === id) {
        setTestResult(heardInput
          ? text.micOk
          : text.micFailed);
      }
    } catch (cause) {
      if (testId.current === id) setError({ detail: String(cause) });
    } finally {
      await cancelVoiceCapture(id).catch(() => {});
      if (testId.current === id) {
        testId.current = null;
        setIsTesting(false);
      }
    }
  }

  async function handleStart() {
    setIsChecking(true);
    setError(null);
    try {
      onStart(await prepareVoiceRegistration(language));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : { detail: String(cause) });
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">{text.preparation}</h2>
      <p className="text-sm text-slate-600">{text.instructions}</p>
      <dl className="space-y-2 rounded-button border border-button-border bg-button-muted p-4 text-sm">
        <div className="flex flex-wrap gap-x-3">
          <dt className="text-slate-600">{text.currentModel}</dt>
          <dd className="font-semibold">{provider === "zonos3" ? "ZONOS3-Mini" : "CosyVoice 3"}</dd>
        </div>
        <div className="flex flex-wrap gap-x-3">
          <dt className="text-slate-600">{text.whisper}</dt>
          <dd className="font-semibold">{isLoading ? text.checkingModel : model?.name ?? text.chooseModel}</dd>
        </div>
      </dl>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">{text.scriptLanguage}</p>
        <LanguageSelect value={language} onChange={setLanguage} ariaLabel={text.scriptLanguage} isDisabled={isChecking} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <MicSelect
          devices={devices}
          value={microphone?.id ?? ""}
          isDisabled={isLoading || isTesting || isChecking}
          onChange={(id) => { setDeviceId(id); setTestResult(null); }}
        />
        <AppButton
          variant="secondary"
          isDisabled={!microphone || isTesting || isChecking}
          onPress={() => void testMicrophone()}
        >
          {isTesting ? text.testing : text.testMic}
        </AppButton>
        {!microphone && !isLoading && (
          <AppButton variant="secondary" onPress={() => {
            setError(null);
            setIsLoading(true);
            setReload((value) => value + 1);
          }}>
            {text.refreshMic}
          </AppButton>
        )}
      </div>
      {isTesting && (
        <div className="space-y-2">
          <p className="text-sm text-slate-600">{text.speak}</p>
          <div
            role="meter" aria-label={text.level}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={level}
            className="h-3 overflow-hidden rounded-full bg-button-border"
          >
            <div className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none" style={{ width: `${level}%` }} />
          </div>
        </div>
      )}
      {testResult && <p role="status" className="text-sm text-slate-600">{testResult}</p>}
      {error && <VoiceErrorMessage error={error} summary={text.preparationError} />}
      <AppButton isDisabled={isLoading || isTesting || isChecking} onPress={() => void handleStart()}>
        {isChecking ? text.checkSetup : text.startSetup}
      </AppButton>
    </div>
  );
}
