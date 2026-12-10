import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, waitFor, within } from "storybook/test";
import AppButton from "@/common/components/ui/button";
import AppModal from "@/common/components/ui/modal";

const meta = {
  id: "common-app-modal",
  title: "Common/AppModal",
  component: AppModal,
  parameters: { layout: "centered" },
  args: {
    title: "変更内容の確認",
    trigger: <AppButton variant="secondary">確認する</AppButton>,
    children: <p>設定を適用しますか？</p>,
    footer: (close) => <AppButton onPress={close}>完了</AppButton>,
  },
} satisfies Meta<typeof AppModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const CloseActions: Story = {
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "確認する" });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "変更内容の確認" });
    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());

    await userEvent.click(trigger);
    const reopened = await screen.findByRole("dialog", { name: "変更内容の確認" });
    await userEvent.click(within(reopened).getByRole("button", { name: "閉じる" }));
    await waitFor(() => expect(reopened).not.toBeInTheDocument());
  },
};
