import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { StudyCandidateList } from "@/features/study/StudyCandidateList";
import { koreanPhrase, chinesePhrase } from "./study-fixtures";

const meta = {
  id: "study-candidate-list",
  title: "Study/2. 会話候補の一覧",
  component: StudyCandidateList,
  decorators: [(Story) => <div className="mx-auto max-w-xl"><Story /></div>],
  args: {
    candidates: [koreanPhrase, chinesePhrase],
    query: "",
    filters: { targetLanguage: null },
    hasMore: true,
    onQueryChange: fn(),
    onFiltersChange: fn(),
    onSelect: fn(),
    onLoadMore: fn(),
  },
} satisfies Meta<typeof StudyCandidateList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("searchbox", { name: "候補を検索" }), "旅");
    await expect(args.onQueryChange).toHaveBeenCalledWith("旅");
    await userEvent.click(canvas.getByRole("button", { name: "さらに表示" }));
    await expect(args.onLoadMore).toHaveBeenCalledOnce();
  },
};

export const Empty: Story = {
  args: { candidates: [], hasMore: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("会話候補はまだありません")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "さらに表示" })).not.toBeInTheDocument();
  },
};

export const NoResults: Story = {
  args: { candidates: [], query: "旅行", hasMore: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("条件に一致する候補はありません")).toBeVisible();
  },
};
