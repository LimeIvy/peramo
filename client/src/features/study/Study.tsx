import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { studyMessages } from "./studyMessages";
import { skipToken, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { isTauri } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { getStudyMessage, listStudyMessages, type StudyCursor } from "./studyApi";
import type { StudyCandidateFilters } from "./StudyCandidateList";
import type { StudyLoadState } from "./StudyLoadStatus";
import type { StudyPracticePanelProps } from "./StudyPracticePanel";
import { StudyPracticeAudio } from "./StudyPracticeAudio";
import { StudyScreen } from "./StudyScreen";

const searchDelayMs = 250;

export default function Study() {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = studyMessages[locale];
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<StudyCandidateFilters>({ targetLanguage: null });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const desktop = isTauri();
  const trimmedQuery = query.trim();
  const searchPending = trimmedQuery !== search;

  useEffect(() => {
    if (!searchPending) return;
    const timer = window.setTimeout(() => setSearch(trimmedQuery), searchDelayMs);
    return () => window.clearTimeout(timer);
  }, [searchPending, trimmedQuery]);

  const messages = useInfiniteQuery({
    queryKey: ["study", "messages", search, filters.targetLanguage],
    queryFn: ({ pageParam }) => listStudyMessages({
      query: search,
      targetLanguage: filters.targetLanguage,
      cursor: pageParam,
    }),
    initialPageParam: null as StudyCursor | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled: desktop && !searchPending,
    networkMode: "always",
    refetchOnWindowFocus: false,
    retry: false,
  });
  const detail = useQuery({
    queryKey: ["study", "message", selectedId],
    queryFn: selectedId ? () => getStudyMessage(selectedId) : skipToken,
    networkMode: "always",
    refetchOnWindowFocus: false,
    retry: false,
  });

  const candidates = desktop && !searchPending ? messages.data?.pages.flatMap((page) => page.items) ?? [] : [];

  function loadMore() {
    if (!messages.isFetching) void messages.fetchNextPage({ cancelRefetch: false });
  }

  let loadState: StudyLoadState | undefined;
  if (!desktop) {
    loadState = { message: labels.desktopOnly };
  } else if (searchPending || messages.isPending) {
    loadState = { message: labels.loadingCandidates };
  } else if (messages.isFetchNextPageError) {
    loadState = { message: labels.loadMoreFailed, onRetry: loadMore };
  } else if (messages.isError) {
    loadState = {
      message: labels.loadFailed,
      onRetry: () => { void messages.refetch({ cancelRefetch: false }); },
    };
  }

  let practice: StudyPracticePanelProps | null = null;
  if (selectedId) {
    const onBack = () => setSelectedId(null);
    if (detail.isError) {
      practice = {
        onBack,
        loadState: {
          message: labels.detailFailed,
          onRetry: () => { void detail.refetch({ cancelRefetch: false }); },
        },
      };
    } else if (detail.data) {
      practice = {
        onBack,
        phrase: detail.data,
        audio: <StudyPracticeAudio key={detail.data.id} phrase={detail.data} />,
      };
    } else {
      practice = { onBack, loadState: { message: labels.loadingDetail } };
    }
  }

  return (
    <StudyScreen
      candidates={candidates}
      query={query}
      filters={filters}
      hasMore={messages.hasNextPage}
      isLoadingMore={messages.isFetchingNextPage}
      loadState={loadState}
      onQueryChange={setQuery}
      onFiltersChange={setFilters}
      onSelect={setSelectedId}
      onLoadMore={loadMore}
      practice={practice}
    />
  );
}
