import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import RadioGroup from "@/common/components/ui/radio-group";

function RadioGroupExample({ isDisabled }: { isDisabled?: boolean }) {
  const [value, setValue] = useState("standard");

  return (
    <div className="max-w-md">
      <RadioGroup
        title="表示モード"
        content="会話画面で使う表示を選びます。"
        value={value}
        onChange={setValue}
        isDisabled={isDisabled}
        options={[
          { value: "standard", title: "標準", content: "原文と翻訳を表示します。" },
          { value: "compact", title: "コンパクト", content: "翻訳だけを表示します。" },
        ]}
      />
    </div>
  );
}

const meta = { title: "HeroUI/RadioGroup", component: RadioGroupExample } satisfies Meta<typeof RadioGroupExample>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Disabled: Story = { args: { isDisabled: true } };
