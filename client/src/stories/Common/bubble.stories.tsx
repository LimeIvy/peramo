import type { Meta, StoryObj } from "@storybook/react-vite";
import { TranslationBubble } from "@/features/translation/TranslationBubble";
import type { TranslationSegment } from "@/features/translation/translationStore";

const meta = {
  title: "Common/TranslationBubble",
  component: TranslationBubble,
  parameters: { layout: "padded" },
} satisfies Meta<typeof TranslationBubble>;

export default meta;
type Story = StoryObj<typeof meta>;

const segment: TranslationSegment = {
  id: 1,
  text: "これで行けるかな",
  translation: "Can we go with this?",
  targetLanguage: "en-US",
  speaker: "self",
  createdAt: Date.now(),
};

export const Self: Story = {
  args: { segment, languageCode: "ja-JP" },
};

export const Other: Story = {
  args: {
    segment: { ...segment, speaker: "other" },
    languageCode: "ja-JP",
  },
};

export const Interim: Story = {
  args: {
    interimText: "音声を認識しています…",
    languageCode: "ja-JP",
  },
};

export const Failed: Story = {
  args: {
    segment: { ...segment, translation: "", targetLanguage: undefined, translationFailed: true },
    languageCode: "ja-JP",
  },
};
