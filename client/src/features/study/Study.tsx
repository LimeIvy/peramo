import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { studyMessages } from "./studyMessages";
import { skipToken, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { isTauri } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { getStudyMessage, listStudyMessages, type StudyCursor } from "./studyApi";
import type { StudyCandidateFilters } from "./StudyCandidateList";
import type { StudyLoadState } from "./StudyLoadStatus";
import type { StudyPhrase, StudyPracticePanelProps } from "./StudyPracticePanel";
import { useTranslationFavorites } from "@/features/translation/translationFavorites";
import { StudyPracticeAudio } from "./StudyPracticeAudio";
import { StudyScreen } from "./StudyScreen";

const searchDelayMs = 250;
const favoritePageSize = 20;

export default function Study() {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = studyMessages[locale];
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<StudyCandidateFilters>({ targetLanguage: null });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [todayOnly, setTodayOnly] = useState(false);
  const [favoriteLimit, setFavoriteLimit] = useState(favoritePageSize);
  const [selectedFavorite, setSelectedFavorite] = useState<StudyPhrase | null>(null);
  const favorites = useTranslationFavorites((state) => state.favorites);
  const loadFavorites = useTranslationFavorites((state) => state.load);
  const desktop = isTauri();
  const queryClient = useQueryClient();
  const showSavedPhrases = favoritesOnly && !todayOnly;
  const now = new Date();
  const createdFrom = todayOnly ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() : undefined;
  const createdBefore = todayOnly ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() : undefined;
  const trimmedQuery = query.trim();
  const searchPending = trimmedQuery !== search;

  useEffect(() => {
    if (!searchPending) return;
    const timer = window.setTimeout(() => setSearch(trimmedQuery), searchDelayMs);
    return () => window.clearTimeout(timer);
  }, [searchPending, trimmedQuery]);

  useEffect(() => {
    if (!todayOnly || !favoritesOnly) return;
    return useTranslationFavorites.subscribe((state, previous) => {
      if (state.favorites !== previous.favorites) {
        void queryClient.invalidateQueries({ queryKey: ["study", "messages"] });
      }
    });
  }, [todayOnly, favoritesOnly, queryClient]);

  const messages = useInfiniteQuery({
    queryKey: ["study", "messages", search, filters.targetLanguage, createdFrom, createdBefore, favoritesOnly],
    queryFn: async ({ pageParam }) => {
      if (favoritesOnly) await loadFavorites();
      return listStudyMessages({
        query: search,
        targetLanguage: filters.targetLanguage,
        cursor: pageParam,
        createdFrom,
        createdBefore,
        favoritesOnly,
      });
    },
    initialPageParam: null as StudyCursor | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled: desktop && !showSavedPhrases && !searchPending,
    networkMode: "always",
    refetchOnWindowFocus: false,
    retry: false,
  });
  const favoriteLoad = useQuery({
    queryKey: ["study", "favorites"],
    queryFn: async () => {
      await loadFavorites();
      return true;
    },
    enabled: showSavedPhrases,
    retry: false,
    networkMode: "always",
    staleTime: Infinity,
  });
  const detail = useQuery({
    queryKey: ["study", "message", selectedId],
    queryFn: selectedId ? () => getStudyMessage(selectedId) : skipToken,
    networkMode: "always",
    refetchOnWindowFocus: false,
    retry: false,
  });

  const favoriteSearch = trimmedQuery.toLocaleLowerCase();
  const matchingFavorites = showSavedPhrases
    ? favorites.filter((phrase) => (
      (!filters.targetLanguage || phrase.targetLanguage === filters.targetLanguage) &&
      (!favoriteSearch || [phrase.sourceText, phrase.translatedText].some(
        (value) => value.toLocaleLowerCase().includes(favoriteSearch),
      ))
    ))
    : [];
  const favoriteCandidates: StudyPhrase[] = matchingFavorites.slice(0, favoriteLimit).map((phrase) => ({
    ...phrase,
    id: JSON.stringify([phrase.sourceLanguage, phrase.sourceText.trim(), phrase.targetLanguage, phrase.translatedText.trim()]),
  }));
  const candidates = showSavedPhrases ? favoriteCandidates
    : desktop && !searchPending ? messages.data?.pages.flatMap((page) => page.items) ?? [] : [];

  function loadMore() {
    if (showSavedPhrases) setFavoriteLimit((limit) => limit + favoritePageSize);
    else if (!messages.isFetching) void messages.fetchNextPage({ cancelRefetch: false });
  }

  let loadState: StudyLoadState | undefined;
  if (showSavedPhrases) {
    if (favoriteLoad.isPending) loadState = { message: labels.loading };
    else if (favoriteLoad.isError) {
      loadState = { message: labels.loadFailed, onRetry: () => { void favoriteLoad.refetch(); } };
    }
  } else if (!desktop) {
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
  if (selectedFavorite) {
    practice = {
      onBack: () => setSelectedFavorite(null),
      phrase: selectedFavorite,
      audio: desktop ? <StudyPracticeAudio key={selectedFavorite.id} phrase={selectedFavorite} /> : undefined,
    };
  } else if (selectedId) {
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
      hasMore={showSavedPhrases ? matchingFavorites.length > favoriteLimit : messages.hasNextPage}
      isLoadingMore={messages.isFetchingNextPage}
      loadState={loadState}
      onQueryChange={(value) => {
        setQuery(value);
        setFavoriteLimit(favoritePageSize);
      }}
      onFiltersChange={(value) => {
        setFilters(value);
        setFavoriteLimit(favoritePageSize);
      }}
      favoritesOnly={favoritesOnly}
      onFavoritesOnlyChange={setFavoritesOnly}
      todayOnly={todayOnly}
      onTodayOnlyChange={desktop ? setTodayOnly : undefined}
      onSelect={(id) => {
        if (showSavedPhrases) setSelectedFavorite(favoriteCandidates.find((phrase) => phrase.id === id) ?? null);
        else setSelectedId(id);
      }}
      onLoadMore={loadMore}
      practice={practice}
    />
  );
}
