import MicSelect from "@/common/components/MicSelect";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { useTtsStore } from "@/common/tts/ttsStore";
import SettingsScreen from "../settings/SettingsScreen";
import { useMicrophoneSelection } from "../stt/useMicrophoneSelection";
import WhisperModelSettings from "../stt/WhisperModelSettings";
import ModelManager from "../translation/ModelManager";
import ZonosServerCheck from "../tts/ZonosServerCheck";
import ZonosSpeechCheck from "../tts/ZonosSpeechCheck";

function DeviceSettings() {
  const { devices, selectedDeviceId, setSelectedDeviceId, error } = useMicrophoneSelection();

  return (
    <div lang="ja" className="space-y-2">
      <MicSelect devices={devices} value={selectedDeviceId} onChange={setSelectedDeviceId} isDisabled={devices.length === 0} />
      {error && <p role="alert" className="text-sm wrap-anywhere text-red-700">マイク一覧を取得できませんでした。{error}</p>}
    </div>
  );
}

export default function Settings() {
  const locale = useUiLocaleStore((state) => state.locale);
  const setLocale = useUiLocaleStore((state) => state.setLocale);
  const provider = useTtsStore((state) => state.provider);
  const setProvider = useTtsStore((state) => state.setProvider);

  return (
    <SettingsScreen
      locale={locale}
      onLocaleChange={setLocale}
      provider={provider}
      onProviderChange={setProvider}
      devices={<DeviceSettings />}
      transcription={<div lang="ja"><WhisperModelSettings /></div>}
      generalExtras={<div lang="ja"><ModelManager /></div>}
      speechExtras={(
        <details
          lang={locale}
          open={provider === "zonos3"}
          className="rounded-3xl border border-button-border bg-button-surface shadow-secondary"
        >
          <summary className="cursor-pointer rounded-3xl px-5 py-4 font-bold sm:px-6">
            {locale === "ja" ? "ZONOS3の起動と停止" : "Start or stop ZONOS3"}
          </summary>
          <div lang="ja">
            <ZonosServerCheck />
            {import.meta.env.DEV && <ZonosSpeechCheck />}
          </div>
        </details>
      )}
    />
  );
}
