import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ComponentProps } from "react";
import { speechLanguages } from "@/common/data/speechLanguages";
import { recordingScripts } from "@/features/voice-registration/challenges";
import VoiceRecordingPanel, { type RecordingPhase } from "@/features/voice-registration/VoiceRecordingPanel";

const script = "この前さ、久しぶりに友達と朝ごはんを食べに行ったんだ。早起きするのめんどくさいなって思ってたんだけど、お店の前を通ったら焼きたてのパンの匂いがしてさ。結局、帰りにも同じパンを買っちゃった。次の休みも行こうかな。";

function RecordingExample(props: ComponentProps<typeof VoiceRecordingPanel>) {
  const [phase, setPhase] = useState<RecordingPhase>("idle");
  const recording = phase === "recording";
  const review = phase === "review";

  return (
    <VoiceRecordingPanel
      {...props}
      phase={phase}
      elapsedSeconds={recording ? 7 : review ? 22 : 0}
      transcript={recording ? props.script.split(/(?<=[.!?。！？])\s*/u)[0] : review ? props.script : ""}
      canContinue={review}
      onStart={() => setPhase("recording")}
      onStop={() => setPhase("review")}
      onCancel={() => setPhase("idle")}
    />
  );
}

const meta = {
  title: "Desktop/Voice Recording",
  component: VoiceRecordingPanel,
  argTypes: {
    script: { control: false },
    scriptLanguage: { control: "select", options: speechLanguages.map(({ code }) => code) },
  },
  args: {
    script,
    scriptLanguage: "ja-JP",
    microphoneName: "既定のマイク",
    whisperModelName: "Whisper small",
    phase: "idle",
    elapsedSeconds: 0,
    transcript: "",
    canContinue: false,
    error: null,
    onStart: () => undefined,
    onStop: () => undefined,
    onContinue: () => undefined,
    onCancel: () => undefined,
  },
  decorators: [(Story) => (
    <div className="mx-auto max-w-2xl p-4 text-button-text sm:p-6">
      <div className="rounded-button border border-button-border bg-button-surface p-5 shadow-secondary">
        <Story />
      </div>
    </div>
  )],
} satisfies Meta<typeof VoiceRecordingPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Flow: Story = {
  render: (args) => <RecordingExample {...args} script={recordingScripts[args.scriptLanguage][0]} />,
};

export const LocalizedScript: Story = {
  ...Flow,
  args: { scriptLanguage: "en-US" },
};

export const TryAgain: Story = {
  argTypes: { scriptLanguage: { control: false } },
  args: {
    phase: "review",
    elapsedSeconds: 5,
    transcript: "この前さ、久しぶりに友達と朝ごはんを食べに行ったんだ。",
    error: "読み上げを確認できませんでした。台本を最初から読み上げてください。",
  },
};
