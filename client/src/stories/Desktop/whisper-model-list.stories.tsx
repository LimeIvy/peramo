import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ComponentProps } from "react";
import { expect } from "storybook/test";
import WhisperModelList from "@/features/stt/WhisperModelList";

const models = [
  { id: "whisper-small", name: "Whisper Small", downloaded: false, sizeBytes: 487_601_967 },
  { id: "whisper-medium", name: "Whisper Medium", downloaded: false, sizeBytes: 1_533_763_059 },
  { id: "whisper-large-v3-turbo", name: "Whisper Large v3 Turbo", downloaded: false, sizeBytes: 1_624_555_275 },
];

const meta = {
  title: "Desktop/WhisperModelList",
  component: WhisperModelList,
  parameters: { layout: "padded" },
  decorators: [(Story) => <div className="max-w-xl"><Story /></div>],
  args: { models, selectedModelId: null, onDownload: () => {}, onSelect: () => {}, onReload: () => {} },
} satisfies Meta<typeof WhisperModelList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Available: Story = {};

export const Refreshing: Story = {
  args: { isLoading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Whisper Small")).toBeVisible();
    await expect(canvas.queryByText("モデル一覧を読み込み中…")).not.toBeInTheDocument();
  },
};

export const Downloading: Story = {
  args: {
    models: [{ ...models[0], downloaded: true }, ...models.slice(1)],
    selectedModelId: "whisper-small",
    progress: { modelId: "whisper-medium", downloadedBytes: 644_180_485, totalBytes: 1_533_763_059 },
  },
};

export const Verifying: Story = {
  args: {
    ...Downloading.args,
    progress: { modelId: "whisper-medium", downloadedBytes: 1_533_763_059, totalBytes: 1_533_763_059 },
  },
};

function SelectableModels(args: ComponentProps<typeof WhisperModelList>) {
  const [selectedModelId, setSelectedModelId] = useState(args.selectedModelId);
  return <WhisperModelList {...args} selectedModelId={selectedModelId} onSelect={setSelectedModelId} />;
}

export const Installed: Story = {
  args: {
    models: models.map((model, index) => ({ ...model, downloaded: index < 2 })),
    selectedModelId: "whisper-small",
  },
  render: (args) => <SelectableModels {...args} />,
};

export const DownloadFailed: Story = {
  args: { error: "Whisper Mediumのダウンロードに失敗しました。" },
};
