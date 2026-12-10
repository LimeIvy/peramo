import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { StudyCandidateRow } from "@/features/study/StudyCandidateRow";

const meta = {
  id: "study-candidate-row",
  title: "Study/1. 会話候補の行",
  component: StudyCandidateRow,
  decorators: [(Story) => <div className="mx-auto max-w-xl"><Story /></div>],
  args: {
    candidate: { id: "1", sourceText: "また一緒にご飯に行こうね。", sourceLanguage: "ja-JP", targetLanguage: "ko-KR" },
    onSelect: fn(),
  },
} satisfies Meta<typeof StudyCandidateRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const candidate = canvas.getByRole("button", { name: /また一緒にご飯に行こうね。.*韓国語/ });
    await userEvent.tab();
    await expect(candidate).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelect).toHaveBeenCalledWith("1");
  },
};

export const LongPhrase: Story = {
  args: {
    candidate: {
      id: "2",
      sourceText: "この前教えてくれたお店に行ってきたよ。料理もおいしかったし、お店の人も親切だったから、今度は一緒に行けたらうれしいな。",
      sourceLanguage: "ja-JP",
      targetLanguage: "zh-CN",
    },
  },
};
