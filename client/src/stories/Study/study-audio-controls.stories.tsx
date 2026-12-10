import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { StudyAudioControls } from "@/features/study/StudyAudioControls";

const meta = {
  id: "study-audio-controls",
  title: "Study/3. 見本音声と録音の操作",
  component: StudyAudioControls,
  decorators: [(Story) => <div className="mx-auto max-w-xl"><Story /></div>],
  args: {
    phase: "idle",
    hasRecording: false,
    onSamplePress: fn(),
    onRecordPress: fn(),
    onRecordingPress: fn(),
  },
} satisfies Meta<typeof StudyAudioControls>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.queryByRole("button", { name: "自分の録音を聞く" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "見本を聞く" }));
    await expect(args.onSamplePress).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole("button", { name: "録音する" }));
    await expect(args.onRecordPress).toHaveBeenCalledOnce();
  },
};

export const PreparingSample: Story = {
  args: { phase: "loading-sample" },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "録音する" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "見本を準備中・キャンセル" }));
    await expect(args.onSamplePress).toHaveBeenCalledOnce();
  },
};

export const Recording: Story = {
  args: { phase: "recording", hasRecording: true },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "見本を聞く" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "自分の録音を聞く" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "録音を停止" }));
    await expect(args.onRecordPress).toHaveBeenCalledOnce();
  },
};

export const Recorded: Story = {
  args: { hasRecording: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "自分の録音を聞く" }));
    await expect(args.onRecordingPress).toHaveBeenCalledOnce();
  },
};

export const SampleError: Story = {
  args: { error: "見本音声を再生できませんでした。" },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("見本音声を再生できませんでした。");
    await userEvent.click(canvas.getByRole("button", { name: "見本を聞く" }));
    await expect(args.onSamplePress).toHaveBeenCalledOnce();
  },
};
