import type { Meta, StoryObj } from "@storybook/react-vite";
import SetupScreen from "@/features/setup/SetupScreen";

const meta = {
  title: "Desktop/Setup",
  component: SetupScreen,
  parameters: { layout: "fullscreen" },
  args: { locale: "ja", onRetry: () => {}, onContinue: () => {} },
} satisfies Meta<typeof SetupScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Installing: Story = {
  args: {
    models: {
      translation: { status: "ready" },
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
      zonos: { status: "error", message: "ZONOS3-Miniのモデルを取得できませんでした。" },
    },
  },
};

export const Ready: Story = {
  args: { models: { translation: { status: "ready" }, zonos: { status: "ready" } } },
};
