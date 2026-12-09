import { composeStory, type Meta, type StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import MicSelect from "@/common/components/MicSelect";
import type { SettingsSection } from "@/common/components/ui/settings-tabs";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import type { TtsProvider } from "@/common/tts/ttsStore";
import SettingsScreen from "@/desktop/settings/SettingsScreen";
import whisperModelListMeta, { Installed } from "./whisper-model-list.stories";

const InstalledWhisperModels = composeStory(Installed, whisperModelListMeta);

function DeviceExample({ locale }: { locale: UiLocale }) {
  const devices = [
    { id: "default", name: locale === "ja" ? "内蔵マイク" : "Built-in microphone", isDefault: true },
    { id: "headset", name: locale === "ja" ? "ヘッドセットのマイク" : "Headset microphone", isDefault: false },
  ];
  const [deviceId, setDeviceId] = useState(devices[0].id);

  return <MicSelect devices={devices} value={deviceId} onChange={setDeviceId} />;
}

function SettingsExample({ defaultSelectedKey }: { defaultSelectedKey?: SettingsSection }) {
  const [locale, setLocale] = useState<UiLocale>("ja");
  const [provider, setProvider] = useState<TtsProvider>("cosyvoice");

  return (
    <main className="min-h-screen bg-button-muted">
      <SettingsScreen
        locale={locale}
        onLocaleChange={setLocale}
        provider={provider}
        onProviderChange={setProvider}
        defaultSelectedKey={defaultSelectedKey}
        devices={<DeviceExample locale={locale} />}
        transcription={<div lang="ja"><InstalledWhisperModels /></div>}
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

export const Devices: Story = {
  args: { defaultSelectedKey: "devices" },
};

export const Transcription: Story = {
  args: { defaultSelectedKey: "transcription" },
};

export const Speech: Story = {
  args: { defaultSelectedKey: "speech" },
};
