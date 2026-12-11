import { composeStory, type Meta, type StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import MicSelect from "@/common/components/MicSelect";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import SettingsScreen from "@/features/settings/SettingsScreen";
import AppInformationSettings from "@/features/settings/AppInformationSettings";
import AppUpdateSettings from "@/features/settings/AppUpdateSettings";
import type { UpdateStatus } from "@/features/settings/appUpdater";
import type { SettingsSection } from "@/features/settings/SettingsTabs";
import type { TtsProvider } from "@/features/tts/ttsStore";
import ZonosPreparation from "@/features/tts/ZonosPreparation";
import type { ZonosRuntimeStatus } from "@/features/tts/zonosRuntime";
import whisperModelListMeta, { Installed } from "./whisper-model-list.stories";

const InstalledWhisperModels = composeStory(Installed, whisperModelListMeta);

const loadExampleTerms = () => Promise.resolve("Storybook用の利用規約サンプルです。");
const loadNoTerms = () => Promise.resolve(null);

function DeviceExample({ locale }: { locale: UiLocale }) {
  const devices = [
    { id: "default", name: "Realtek Audio", isDefault: true },
    { id: "headset", name: locale === "ja" ? "ヘッドセットのマイク" : "Headset microphone", isDefault: false },
  ];
  const [deviceId, setDeviceId] = useState(devices[0].id);

  return <MicSelect devices={devices} value={deviceId} onChange={setDeviceId} label={locale === "ja" ? "マイク" : "Microphone"} fullWidth />;
}

function SettingsExample({ defaultSelectedKey, zonos, update, showTerms }: {
  defaultSelectedKey?: SettingsSection;
  zonos?: ZonosRuntimeStatus;
  update?: UpdateStatus;
  showTerms?: boolean;
}) {
  const [locale, setLocale] = useState<UiLocale>("ja");
  const [provider, setProvider] = useState<TtsProvider>(zonos ? "zonos3" : "cosyvoice");

  return (
    <main className="min-h-screen bg-button-muted">
      <SettingsScreen
        locale={locale}
        onLocaleChange={setLocale}
        provider={provider}
        onProviderChange={setProvider}
        defaultSelectedKey={defaultSelectedKey}
        generalExtras={(
          <>
            {update && <AppUpdateSettings locale={locale} update={update} onCheck={() => {}} onInstall={() => {}} />}
            <AppInformationSettings locale={locale} version="0.1.1" loadTerms={showTerms ? loadExampleTerms : loadNoTerms} />
          </>
        )}
        sampleOutputDevices={[
          { deviceId: "realtek", label: locale === "ja" ? "スピーカー (Realtek Audio)" : "Speakers (Realtek Audio)" },
          { deviceId: "cable", label: "CABLE Input (VB-Audio Virtual Cable)" },
        ]}
        microphone={<DeviceExample locale={locale} />}
        transcription={<div lang="ja"><InstalledWhisperModels /></div>}
        speechExtras={zonos && provider === "zonos3" && <ZonosPreparation state={zonos} locale={locale} onRetry={() => {}} />}
      />
    </main>
  );
}

const meta = {
  title: "Desktop/SettingsTabs",
  component: SettingsExample,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof SettingsExample>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithTerms: Story = {
  args: { showTerms: true },
};

export const UpdateAvailable: Story = {
  args: { update: { status: "available", version: "0.1.2", notes: "アプリの動作を改善しました。" } },
};

export const UpdateDownloading: Story = {
  args: { update: { status: "downloading", percent: 42 } },
};

export const Devices: Story = {
  args: { defaultSelectedKey: "devices" },
};

export const Transcription: Story = {
  args: { defaultSelectedKey: "transcription" },
};

export const Speech: Story = {
  args: { defaultSelectedKey: "speech" },
};

export const SpeechInstalling: Story = {
  args: {
    defaultSelectedKey: "speech",
    zonos: {
      status: "installing",
      progress: { modelId: "zonos3-backbone-ptq.gguf", downloadedBytes: 331_575_312, totalBytes: 663_150_624 },
    },
  },
};
