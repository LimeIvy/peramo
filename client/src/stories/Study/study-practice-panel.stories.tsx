import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { StudyAudioControls } from "@/features/study/StudyAudioControls";
import { StudyPracticePanel } from "@/features/study/StudyPracticePanel";
import { chinesePhrase, japanesePhrase, koreanPhrase } from "./study-fixtures";

const meta = {
  id: "study-practice-panel",
  title: "Study/4. 発音練習",
  component: StudyPracticePanel,
  decorators: [(Story) => <div className="mx-auto max-w-xl"><Story /></div>],
  args: {
    phrase: koreanPhrase,
    audio: <StudyAudioControls phase="idle" hasRecording={false} onSamplePress={fn()} onRecordPress={fn()} onRecordingPress={fn()} />,
    onBack: fn(),
  },
} satisfies Meta<typeof StudyPracticePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Korean: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const reading = canvas.getByText("タウメ", { selector: "rt" });
    await expect(reading.closest("ruby")).toHaveTextContent("다음에");
    await expect(reading.closest("p")).toHaveAttribute("lang", "ko-KR");
    const back = canvas.getByRole("button", { name: "会話候補へ戻る" });
    await expect(back).toHaveStyle({ color: "rgb(255, 255, 255)" });
    await expect(canvas.getByRole("button", { name: "見本を聞く" })).toHaveStyle({ color: "rgb(255, 255, 255)" });
    await userEvent.click(back);
    await expect(args.onBack).toHaveBeenCalledOnce();
  },
};

export const LongChinesePhrase: Story = { args: { phrase: chinesePhrase } };

export const Japanese: Story = {
  args: { phrase: japanesePhrase },
  play: async ({ canvas }) => {
    const reading = canvas.getByText("きょう", { selector: "rt" });
    await expect(reading.closest("ruby")).toHaveTextContent("今日");
    await expect(reading.closest("p")).toHaveTextContent("よかったよ。");
  },
};

export const WithoutReading: Story = {
  args: { phrase: { ...japanesePhrase, readings: undefined } },
  play: async ({ canvas }) => {
    const translation = canvas.getByText(japanesePhrase.translatedText);
    await expect(translation).toBeVisible();
    await expect(translation.querySelector("rt")).toBeNull();
  },
};
