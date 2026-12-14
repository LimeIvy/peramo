import type { Meta, StoryObj } from "@storybook/react-vite";
import { useArgs } from "storybook/preview-api";
import { uiLanguages } from "@/common/stores/uiLocaleStore";
import SetupScreen from "@/features/setup/SetupScreen";

const meta = {
  title: "Desktop/Setup",
  component: SetupScreen,
  parameters: { layout: "fullscreen" },
  argTypes: { locale: { control: "select", options: uiLanguages.map(({ id }) => id) } },
  render: function SetupPreview(args) {
    const [, updateArgs] = useArgs();
    return <SetupScreen {...args} onLocaleChange={(locale) => updateArgs({ locale })} />;
  },
  args: { locale: "ja", onRetry: () => {}, onContinue: () => {} },
} satisfies Meta<typeof SetupScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Installing: Story = {
  args: {
    models: {
      translation: { status: "ready" },
      whisper: { status: "installing", progress: { modelId: "whisper-small", downloadedBytes: 120_000_000, totalBytes: 487_601_967 } },
      zonos: {
        status: "installing",
        progress: { modelId: "zonos3-backbone-ptq.gguf", downloadedBytes: 398_000_000, totalBytes: 663_150_624 },
      },
    },
  },
};

export const Failed: Story = {
  args: {
    models: {
      translation: { status: "ready" },
      whisper: { status: "error", message: "Whisper Smallのダウンロードに失敗しました。" },
      zonos: { status: "error", message: "ZONOS3-Miniのモデルを取得できませんでした。" },
    },
  },
};

export const Ready: Story = {
  args: { models: { translation: { status: "ready" }, whisper: { status: "ready" }, zonos: { status: "ready" } } },
};
