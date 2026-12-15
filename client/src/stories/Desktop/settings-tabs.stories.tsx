import { composeStory, type Meta, type StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";
import { MemoryRouter } from "react-router-dom";
import { releaseFeatures } from "@/app/releaseFeatures";
import MicSelect from "@/common/components/MicSelect";
import { useUiLocaleStore, type UiLocale } from "@/common/stores/uiLocaleStore";
import SettingsScreen from "@/features/settings/SettingsScreen";
import AppInformationSettings from "@/features/settings/AppInformationSettings";
import AppUpdateSettings from "@/features/settings/AppUpdateSettings";
import AlwaysOnTopSettings from "@/features/settings/AlwaysOnTopSettings";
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

  return <MicSelect devices={devices} value={deviceId} onChange={setDeviceId} fullWidth />;
}

function SettingsExample({ defaultSelectedKey, zonos, update, showTerms, hasVoiceProfiles }: {
  defaultSelectedKey?: SettingsSection;
  zonos?: ZonosRuntimeStatus;
  update?: UpdateStatus;
  showTerms?: boolean;
  hasVoiceProfiles?: boolean;
}) {
  const { locale, setLocale } = useUiLocaleStore();
  const [provider, setProvider] = useState<TtsProvider>("zonos3");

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
            <AlwaysOnTopSettings locale={locale} apply={() => Promise.resolve()} />
            {update && <AppUpdateSettings locale={locale} update={update} onCheck={() => {}} onInstall={() => {}} />}
            <AppInformationSettings locale={locale} version="0.1.1" loadTerms={showTerms ? loadExampleTerms : loadNoTerms} />
          </>
        )}
        sampleOutputDevices={[
          { deviceId: "realtek", label: locale === "ja" ? "スピーカー (Realtek Audio)" : "Speakers (Realtek Audio)" },
          { deviceId: "cable", label: "CABLE Input (VB-Audio Virtual Cable)" },
        ]}
        microphone={<DeviceExample locale={locale} />}
        transcription={<InstalledWhisperModels />}
        speechExtras={zonos && provider === "zonos3" && (
          <ZonosPreparation state={zonos} locale={locale} hasVoiceProfiles={hasVoiceProfiles} onRetry={() => {}} />
        )}
      />
    </main>
  );
}

const meta = {
  title: "Desktop/SettingsTabs",
  component: SettingsExample,
  parameters: { layout: "fullscreen" },
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
} satisfies Meta<typeof SettingsExample>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("switch", { name: "最前面に固定" });
    await expect(toggle).not.toBeChecked();
    await userEvent.click(canvas.getByText("最前面に固定"));
    await expect(toggle).toBeChecked();
  },
};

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

export const SpeechWithoutProfile: Story = {
  args: { defaultSelectedKey: "speech", zonos: { status: "ready" }, hasVoiceProfiles: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "声を生成" })).toHaveAttribute("href", "/sound-clone");
    await expect(canvas.getAllByRole("radio")).toHaveLength(releaseFeatures.cloudSpeech ? 2 : 1);
  },
};

export const SpeechWithProfile: Story = {
  args: { defaultSelectedKey: "speech", zonos: { status: "ready" }, hasVoiceProfiles: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("link", { name: "声を生成" })).not.toBeInTheDocument();
  },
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
