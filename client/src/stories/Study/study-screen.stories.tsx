import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { expect, screen, waitFor, within } from "storybook/test";
import { getSpeechLanguage } from "@/common/data/speechLanguages";
import { StudyAudioControls, type StudyAudioPhase } from "@/features/study/StudyAudioControls";
import type { StudyCandidateFilters } from "@/features/study/StudyCandidateList";
import type { StudyPhrase } from "@/features/study/StudyPracticePanel";
import { StudyScreen } from "@/features/study/StudyScreen";
import Study from "@/features/study/Study";
import { useTranslationFavorites } from "@/features/translation/translationFavorites";
import { chinesePhrase, japanesePhrase, koreanPhrase } from "./study-fixtures";

const pageSize = 20;
const examples: StudyPhrase[] = [
  koreanPhrase,
  chinesePhrase,
  ...[
    ["おはよう。よく眠れた？", "좋은 아침이야. 잘 잤어?"],
    ["今日は何を食べたい？", "오늘은 뭐 먹고 싶어?"],
    ["駅まで迎えに行くね。", "역까지 데리러 갈게."],
    ["着いたら連絡してね。", "도착하면 연락해 줘."],
    ["少し遅れそう。", "조금 늦을 것 같아."],
    ["待っててくれてありがとう。", "기다려 줘서 고마워."],
    ["窓を開けてもいい？", "창문 열어도 돼?"],
    ["この席、空いてる？", "이 자리 비었어?"],
    ["今日は私がおごるね。", "오늘은 내가 살게."],
    ["この曲、前に聴いたことあるよ。", "이 노래 예전에 들어 본 적 있어."],
    ["一緒に写真を撮ろう。", "같이 사진 찍자."],
    ["もう少しゆっくり話してくれる？", "조금만 천천히 말해 줄래?"],
    ["そう言ってくれてうれしい。", "그렇게 말해 줘서 기뻐."],
    ["手伝えることがあったら言ってね。", "도울 일이 있으면 말해 줘."],
    ["雨が降りそうだから傘を持っていこう。", "비가 올 것 같으니까 우산 가져가자."],
    ["明日、時間はある？", "내일 시간 있어?"],
    ["外の空気を吸いに行こう。", "바깥바람 쐬러 가자."],
    ["今度、家にも遊びに来てね。", "다음에 우리 집에도 놀러 와."],
    ["帰り道、気をつけてね。", "가는 길 조심해."],
    ["おやすみ。また明日。", "잘 자. 내일 봐."],
  ].map(([sourceText, translatedText], index) => ({
    id: String(28 - index),
    sourceText,
    translatedText,
    sourceLanguage: "ja-JP" as const,
    targetLanguage: "ko-KR" as const,
  })),
  japanesePhrase,
];

function StudyExample({ initialPhrase = null }: { initialPhrase?: StudyPhrase | null }) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<StudyCandidateFilters>({ targetLanguage: null });
  const [limit, setLimit] = useState(pageSize);
  const [selected, setSelected] = useState(initialPhrase);
  const [phase, setPhase] = useState<StudyAudioPhase>("idle");
  const [hasRecording, setHasRecording] = useState(false);
  const search = query.trim().toLocaleLowerCase();
  const matches = examples.filter((phrase) => (
    (!filters.targetLanguage || phrase.targetLanguage === filters.targetLanguage) &&
    (!search || [phrase.sourceText, phrase.translatedText, getSpeechLanguage(phrase.targetLanguage).name]
      .some((text) => text.toLocaleLowerCase().includes(search)))
  ));

  return (
    <StudyScreen
      candidates={matches.slice(0, limit)}
      hasMore={matches.length > limit}
      query={query}
      filters={filters}
      onQueryChange={(value) => {
        setQuery(value);
        setLimit(pageSize);
      }}
      onFiltersChange={(nextFilters) => {
        setFilters(nextFilters);
        setLimit(pageSize);
      }}
      onLoadMore={() => setLimit((current) => current + pageSize)}
      onSelect={(id) => setSelected(examples.find((phrase) => phrase.id === id) ?? null)}
      practice={selected && {
        phrase: selected,
        onBack: () => {
          setSelected(null);
          setPhase("idle");
          setHasRecording(false);
        },
        audio: (
          <StudyAudioControls
            phase={phase}
            hasRecording={hasRecording}
            onSamplePress={() => setPhase(phase === "idle" ? "playing-sample" : "idle")}
            onRecordPress={() => {
              if (phase === "recording") setHasRecording(true);
              setPhase(phase === "recording" ? "idle" : "recording");
            }}
            onRecordingPress={() => setPhase(phase === "idle" ? "playing-recording" : "idle")}
          />
        ),
      }}
    />
  );
}

const meta = {
  id: "study-screen",
  title: "Study/5. 学習タブ",
  component: StudyScreen,
  parameters: { layout: "fullscreen" },
  decorators: [(Story) => <div className="h-dvh" lang="ja"><Story /></div>],
} satisfies Meta<typeof StudyScreen>;

export default meta;
type Story = StoryObj;

export const Browse: Story = { render: () => <StudyExample /> };

const favoritesQueryClient = new QueryClient();

export const FavoritesOnly: Story = {
  beforeEach: () => {
    const previous = useTranslationFavorites.getState().favorites;
    useTranslationFavorites.setState({ favorites: [koreanPhrase, chinesePhrase] });
    return () => useTranslationFavorites.setState({ favorites: previous });
  },
  render: () => (
    <QueryClientProvider client={favoritesQueryClient}><Study /></QueryClientProvider>
  ),
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("button", { name: "お気に入りのみ" });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(await canvas.findAllByRole("listitem")).toHaveLength(2);

    const search = canvas.getByRole("searchbox", { name: "候補を検索" });
    await userEvent.type(search, "ご飯");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(canvas.getByRole("button", { name: /また一緒にご飯に行こうね/ }));
    await expect(canvas.getByRole("heading", { name: "発音練習" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "会話候補へ戻る" }));
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await userEvent.clear(search);
  },
};

export const TodayOnly: Story = {
  beforeEach: () => {
    const runtime = globalThis as typeof globalThis & { isTauri?: boolean };
    const previous = runtime.isTauri;
    const previousFavorites = useTranslationFavorites.getState().favorites;
    runtime.isTauri = true;
    useTranslationFavorites.setState({ favorites: [koreanPhrase] });
    const items = [koreanPhrase, chinesePhrase].map((phrase, index) => ({
      ...phrase,
      id: `00000000-0000-4000-8000-00000000000${index}`,
      sourcePreview: phrase.sourceText,
    }));
    mockIPC((command, args) => {
      if (command !== "list_study_messages") return;
      const { input } = args as { input: { createdFrom?: number; favoritesOnly?: boolean } };
      return {
        items: input.favoritesOnly ? items.slice(0, 1) : input.createdFrom ? items.slice(0, 1) : items,
        nextCursor: null,
      };
    });
    return () => {
      clearMocks();
      runtime.isTauri = previous;
      useTranslationFavorites.setState({ favorites: previousFavorites });
      favoritesQueryClient.clear();
    };
  },
  render: () => (
    <QueryClientProvider client={favoritesQueryClient}><Study /></QueryClientProvider>
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findAllByRole("listitem")).toHaveLength(2);
    const today = canvas.getByRole("button", { name: "今日の文章のみ" });
    await userEvent.click(today);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(1));
    const favorite = canvas.getByRole("button", { name: "お気に入りのみ" });
    await userEvent.click(favorite);
    await expect(today).toHaveAttribute("aria-pressed", "true");
    await expect(favorite).toHaveAttribute("aria-pressed", "true");
    await expect(favorite.querySelector("svg")).toHaveClass("fill-yellow-300");
    await expect(await canvas.findByRole("listitem")).toBeVisible();
  },
};

export const Practice: Story = { render: () => <StudyExample initialPhrase={chinesePhrase} /> };

export const FilterByTargetLanguage: Story = {
  render: () => <StudyExample />,
  play: async ({ canvas, userEvent }) => {
    const filter = canvas.getByRole("button", { name: /^フィルター/ });
    async function openFilter() {
      await userEvent.click(filter);
      const dialog = await screen.findByRole("dialog", { name: "フィルター" });
      await waitFor(() => expect(dialog).toBeVisible());
      return within(dialog);
    }

    async function selectLanguage(dialog: ReturnType<typeof within>, name: string) {
      await userEvent.click(dialog.getByRole("button", { name: /(^| )言語$/ }));
      await userEvent.click(await screen.findByRole("option", { name }));
      await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    }

    let dialog = await openFilter();
    await selectLanguage(dialog, "中国語");
    await userEvent.click(dialog.getByRole("button", { name: "適用" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "フィルター" })).not.toBeInTheDocument());
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await expect(canvas.queryByRole("button", { name: "さらに表示" })).not.toBeInTheDocument();

    const search = canvas.getByRole("searchbox", { name: "候補を検索" });
    await userEvent.type(search, "お店");
    const candidate = canvas.getByRole("button", { name: /この前教えてくれたお店/ });
    await userEvent.click(candidate);
    await userEvent.click(canvas.getByRole("button", { name: "会話候補へ戻る" }));
    await expect(filter).toHaveTextContent("中国語");
    await expect(search).toHaveValue("お店");

    await userEvent.clear(search);
    await userEvent.type(search, "ご飯");
    await expect(canvas.getByRole("status")).toHaveTextContent("条件に一致する候補はありません");

    dialog = await openFilter();
    await expect(dialog.getByRole("button", { name: /中国語.*言語|言語.*中国語/ })).toBeVisible();
    await selectLanguage(dialog, "韓国語");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(filter).toHaveFocus());
    await expect(filter).toHaveTextContent("中国語");

    dialog = await openFilter();
    await userEvent.click(dialog.getByRole("button", { name: "すべての言語" }));
    await waitFor(() => expect(filter).toHaveFocus());
    await expect(canvas.getByRole("button", { name: /また一緒にご飯に行こうね/ })).toBeVisible();

    await userEvent.clear(search);
    dialog = await openFilter();
    await selectLanguage(dialog, "韓国語");
    await userEvent.click(dialog.getByRole("button", { name: "適用" }));
    await waitFor(() => expect(filter).toHaveFocus());
    const koreanCount = examples.filter((phrase) => phrase.targetLanguage === "ko-KR").length;
    await expect(canvas.getAllByRole("listitem")).toHaveLength(pageSize);
    await userEvent.click(canvas.getByRole("button", { name: "さらに表示" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(koreanCount);
    await expect(canvas.queryByRole("button", { name: "さらに表示" })).not.toBeInTheDocument();
  },
};

export const PracticeFlow: Story = {
  render: () => <StudyExample />,
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole("searchbox", { name: "候補を検索" });
    await userEvent.type(search, "ご飯");
    const candidate = canvas.getByRole("button", { name: /また一緒にご飯に行こうね/ });
    await userEvent.click(candidate);
    await expect(search).not.toBeVisible();
    await expect(canvas.getByText("タウメ", { selector: "rt" })).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "見本を聞く" }));
    await expect(canvas.getByRole("button", { name: "録音する" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "見本を停止" }));
    await userEvent.click(canvas.getByRole("button", { name: "録音する" }));
    await userEvent.click(canvas.getByRole("button", { name: "録音を停止" }));
    await userEvent.click(canvas.getByRole("button", { name: "自分の録音を聞く" }));
    await userEvent.click(canvas.getByRole("button", { name: "自分の録音を停止" }));

    await userEvent.click(canvas.getByRole("button", { name: "会話候補へ戻る" }));
    await expect(search).toBeVisible();
    await expect(search).toHaveValue("ご飯");
    await expect(candidate).toHaveFocus();
  },
};

export const FindOlderPhrases: Story = {
  render: () => <StudyExample />,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getAllByRole("listitem")).toHaveLength(pageSize);
    const search = canvas.getByRole("searchbox", { name: "候補を検索" });
    await userEvent.type(search, "日本語");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await expect(canvas.getByRole("button", { name: /오늘은 얘기할 수 있어서 좋았어/ })).toBeVisible();

    await userEvent.clear(search);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(pageSize);
    await userEvent.click(canvas.getByRole("button", { name: "さらに表示" }));
    await expect(canvas.getAllByRole("listitem")).toHaveLength(examples.length);
    await expect(canvas.queryByRole("button", { name: "さらに表示" })).not.toBeInTheDocument();

    const olderCandidate = canvas.getByRole("button", { name: /오늘은 얘기할 수 있어서 좋았어/ });
    olderCandidate.scrollIntoView({ block: "end" });
    const previousTop = olderCandidate.getBoundingClientRect().top;
    await userEvent.click(olderCandidate);
    await expect(canvas.getByText("きょう", { selector: "rt" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "会話候補へ戻る" }));
    await expect(olderCandidate.getBoundingClientRect().top).toBeCloseTo(previousTop, 0);
  },
};
