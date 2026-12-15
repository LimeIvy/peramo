import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, waitFor } from "storybook/test";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import type { Channel } from "@tauri-apps/api/core";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AppLayout from "@/app/AppLayout";
import { useLocalStartup } from "@/app/localStartup";
import Conversation from "@/features/conversation/Conversation";
import Settings from "@/features/settings/Settings";
import { useMicStore } from "@/features/stt/micStore";
import { useLanguageStore } from "@/features/translation/languageStore";
import { useTranslationStore } from "@/features/translation/translationStore";
import { useTtsStore } from "@/features/tts/ttsStore";

const queryClient = new QueryClient();

const meta = {
  title: "Desktop/Conversation",
  component: Conversation,
  parameters: { layout: "fullscreen" },
  decorators: [(Story) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/conversation"]}>
        <Routes>
          <Route path="/conversation/*" element={<div className="flex h-dvh flex-col"><Story /></div>} />
          <Route path="/settings/*" element={<Settings />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )],
} satisfies Meta<typeof Conversation>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const MaskedWords: Story = {
  beforeEach: () => {
    const previous = useTranslationStore.getState().segments;
    useTranslationStore.setState({
      segments: [{
        id: -1,
        createdAt: 1,
        speaker: "self",
        text: "また一緒に遊ぼう！",
        translation: "Let's play together again.",
        targetLanguage: "en-US",
        languages: { sourceLanguage: "ja-JP", targetLanguage: "en-US" },
        maskWords: ["play", "again"],
        sourceWordHints: [{ start: 0, end: 2 }, { start: 5, end: 8 }],
      }],
    });
    return () => useTranslationStore.setState({ segments: previous });
  },
  play: async ({ canvas, userEvent }) => {
    const hidden = canvas.getAllByRole("button", { name: "隠れた単語を表示" });
    await expect(hidden).toHaveLength(2);
    await userEvent.click(hidden[0]);
    await expect(canvas.getAllByRole("button", { name: "隠れた単語を表示" })).toHaveLength(1);
    const revealed = canvas.getByRole("button", { name: "play · 単語を隠す" });
    await expect(revealed).toHaveTextContent("play");
    await expect(canvas.getByText("遊ぼう", { selector: "span" })).toHaveClass("underline");
    await expect(canvas.getByText("遊ぼう", { selector: "span" }).closest("p")).not.toHaveClass("underline");
    await userEvent.click(revealed);
    await expect(canvas.getAllByRole("button", { name: "隠れた単語を表示" })).toHaveLength(2);
  },
};

export const Favorites: Story = {
  beforeEach: () => {
    const previous = useTranslationStore.getState().segments;
    useTranslationStore.setState({
      segments: [
        { id: -1, createdAt: 1, speaker: "other", text: "Have you been here before?", translation: "ここに来たことはありますか？", targetLanguage: "ja-JP", languages: { sourceLanguage: "en-US", targetLanguage: "ja-JP" } },
        { id: -2, createdAt: 2, speaker: "self", text: "初めてです。おすすめはありますか？", translation: "It's my first time. What would you recommend?", targetLanguage: "en-US", languages: { sourceLanguage: "ja-JP", targetLanguage: "en-US" } },
        { id: -3, createdAt: 3, speaker: "other", text: "The rooftop has a great view.", translation: "屋上からの景色がきれいですよ。", targetLanguage: "ja-JP", languages: { sourceLanguage: "en-US", targetLanguage: "ja-JP" } },
      ],
    });
    return () => useTranslationStore.setState({ segments: previous });
  },
};

export const PreparingModels: Story = {
  beforeEach: () => {
    const previous = useLocalStartup.getState();
    useLocalStartup.setState({ translation: { status: "starting" } });
    return () => useLocalStartup.setState(previous);
  },
  render: () => (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Conversation />} />
      </Route>
    </Routes>
  ),
  play: async ({ canvas }) => {
    const status = canvas.getByRole("status");
    const page = canvas.getByRole("main");
    const footer = canvas.getByRole("textbox", { name: "翻訳する文章" }).closest("footer")!;
    await expect(status).toBeVisible();
    await expect(page.scrollHeight).toBe(page.clientHeight);
    await expect(footer.getBoundingClientRect().bottom).toBe(page.getBoundingClientRect().bottom);
  },
};

type TestRecordingEvent =
  | { kind: "update"; confirmed: string[]; interim: string }
  | { kind: "finished" };

let recordingEvents: Channel<TestRecordingEvent> | undefined;
let recordingDeviceId: string | undefined;
const audioClips: StoryAudio[] = [];

class StoryAudio {
  onended: (() => void) | null = null;
  playing = false;

  constructor() { audioClips.push(this); }
  async setSinkId() {}
  async play() { this.playing = true; }
  pause() { this.playing = false; }
  removeAttribute() {}
  load() {}
}

function mockConversation() {
  useTranslationStore.getState().clear();
  const originalAudio = globalThis.Audio;
  const originalFetch = globalThis.fetch;
  const originalProvider = useTtsStore.getState().provider;
  const originalDeviceId = useMicStore.getState().micDeviceId;
  const previousMonitor = localStorage.getItem("ttsMonitorEnabled");
  localStorage.setItem("ttsMonitorEnabled", "false");
  // Exercise the cloud playback queue independently of release availability.
  useTtsStore.setState({ provider: "cosyvoice" });
  useMicStore.getState().setMicDeviceId("story-headset");
  globalThis.Audio = StoryAudio as unknown as typeof Audio;
  globalThis.fetch = (input, init) => {
    if (input === "http://127.0.0.1:8080/v1/chat/completions") {
      return Promise.resolve(Response.json({ choices: [{ message: { content: "Translation ready" } }] }));
    }
    if (typeof input === "string" && input.endsWith("/api/v1/tts")) {
      return Promise.resolve(new Response(new Blob(["simulated narration"], { type: "audio/wav" })));
    }
    return originalFetch(input, init);
  };
  mockIPC((command, args) => {
    switch (command) {
      case "list_input_devices":
        return [
          { id: "story-mic", name: "内蔵マイク", isDefault: true },
          { id: "story-headset", name: "ヘッドセット", isDefault: false },
        ];
      case "start_recording":
        ({ events: recordingEvents, deviceId: recordingDeviceId } = args as {
          events: Channel<TestRecordingEvent>;
          deviceId: string;
        });
        recordingEvents?.onmessage({ kind: "update", confirmed: [], interim: "明日は、朝から" });
        break;
      case "stop_recording":
        recordingEvents?.onmessage({ kind: "update", confirmed: ["集合は十時"], interim: "" });
        recordingEvents?.onmessage({ kind: "finished" });
        break;
      case "load_selected_voice_profile":
        throw new Error("Storybook uses simulated recording.");
    }
  });
  return () => {
    recordingEvents = undefined;
    recordingDeviceId = undefined;
    globalThis.Audio = originalAudio;
    globalThis.fetch = originalFetch;
    useTtsStore.getState().setProvider(originalProvider);
    useMicStore.getState().setMicDeviceId(originalDeviceId);
    if (previousMonitor === null) localStorage.removeItem("ttsMonitorEnabled");
    else localStorage.setItem("ttsMonitorEnabled", previousMonitor);
    clearMocks();
    useTranslationStore.getState().clear();
    audioClips.length = 0;
  };
}

export const LiveRecording: Story = {
  beforeEach: mockConversation,
  play: async ({ canvas, userEvent }) => {
    const start = await canvas.findByRole("button", { name: "録音開始" });
    await waitFor(() => expect(start).toBeEnabled());
    await expect(start.querySelector(".lucide-audio-lines")).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /内蔵マイク|ヘッドセット/ })).not.toBeInTheDocument();
    await userEvent.click(start);
    await expect(await canvas.findByText("明日は、朝から")).toBeVisible();
    await expect(recordingDeviceId).toBe("story-headset");
    await expect(useTranslationStore.getState().segments).toHaveLength(0);

    recordingEvents?.onmessage({ kind: "update", confirmed: ["明日は、朝から雨です。"], interim: "集合は" });
    await expect(await canvas.findByText("明日は、朝から雨です。")).toBeVisible();
    const draft = await canvas.findByText("集合は");
    await expect(draft).toBeVisible();
    await waitFor(() => expect(draft.getBoundingClientRect().bottom)
      .toBeLessThanOrEqual(canvas.getByRole("contentinfo").getBoundingClientRect().top));
    await expect(await canvas.findByText("Translation ready")).toBeVisible();
    await expect(await canvas.findByRole("button", { name: "再生を停止" })).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "録音停止" }));
    await expect(await canvas.findByText("集合は十時")).toBeVisible();
    await expect(canvas.queryByText("集合は")).not.toBeInTheDocument();
    await expect(canvas.getAllByText("明日は、朝から雨です。")).toHaveLength(1);

    const waiting = await canvas.findByRole("button", { name: "再生待ちをキャンセル" });
    await expect(audioClips).toHaveLength(1);
    await userEvent.click(waiting);
    await userEvent.click(await canvas.findByRole("button", { name: "音声を再生" }));
    await expect(await canvas.findByRole("button", { name: "再生待ちをキャンセル" })).toBeVisible();
    audioClips[0].onended?.();
    await waitFor(() => expect(audioClips.map((clip) => clip.playing)).toEqual([false, true]));
    await userEvent.click(await canvas.findByRole("button", { name: "音声を再生" }));
    await expect(await canvas.findByRole("button", { name: "再生待ちをキャンセル" })).toBeVisible();
  },
};

export const TypedTranslation: Story = {
  beforeEach: mockConversation,
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "翻訳する文章" });
    const send = canvas.getByRole("button", { name: "翻訳" });
    const initialHeight = field.offsetHeight;
    await expect(field.closest("label")!.offsetHeight).toBe(send.offsetHeight);
    await expect(initialHeight).toBe(parseFloat(getComputedStyle(field).lineHeight));
    await expect(send).toBeDisabled();
    await userEvent.type(field, "   ");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await expect(useTranslationStore.getState().segments).toHaveLength(0);
    await userEvent.clear(field);

    const source = "駅までお願いします。\nこちらで待ちます。\nまた後で。";
    await userEvent.type(field, source.replaceAll("\n", "{Enter}"));
    await expect(field).toHaveValue(source);
    await expect(field.offsetHeight).toBeGreaterThan(initialHeight);
    await expect(field.scrollHeight).toBe(field.clientHeight);
    await fireEvent.keyDown(field, { key: "Enter", ctrlKey: true, isComposing: true });
    await expect(useTranslationStore.getState().segments).toHaveLength(0);
    await userEvent.click(send);
    await expect(await canvas.findByText("Translation ready")).toBeVisible();
    await expect(field).toHaveValue("");
    await expect(field.offsetHeight).toBe(initialHeight);
    await expect(field).toHaveFocus();
    const { sourceLanguage, targetLanguage } = useLanguageStore.getState();
    await expect(useTranslationStore.getState().segments[0]).toMatchObject({
      text: source,
      speaker: "self",
      languages: { sourceLanguage, targetLanguage },
    });

    await userEvent.type(field, "もう一度お願いします。");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await expect(await canvas.findByText("もう一度お願いします。")).toBeVisible();
    await expect(field).toHaveValue("");
  },
};
