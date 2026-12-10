import { Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import LanguageSelect from "@/common/components/LanguageSelect";
import AppButton from "@/common/components/ui/button";
import AppModal from "@/common/components/ui/modal";
import { getSpeechLanguage, speechLanguages, type SpeechLanguageCode } from "@/common/data/speechLanguages";
import { StudyCandidateRow, type StudyCandidate } from "./StudyCandidateRow";
import { StudyLoadStatus, type StudyLoadState } from "./StudyLoadStatus";

const defaultTargetLanguage = speechLanguages[0].code;

export type StudyCandidateFilters = {
  targetLanguage: SpeechLanguageCode | null;
};

export type StudyCandidateListProps = {
  candidates: readonly StudyCandidate[];
  query: string;
  filters: StudyCandidateFilters;
  hasMore: boolean;
  loadState?: StudyLoadState;
  isLoadingMore?: boolean;
  onQueryChange: (query: string) => void;
  onFiltersChange: (filters: StudyCandidateFilters) => void;
  onSelect: (id: string) => void;
  onLoadMore: () => void;
};

export function StudyCandidateList({
  candidates, query, filters, hasMore, loadState, isLoadingMore, onQueryChange, onFiltersChange, onSelect, onLoadMore,
}: StudyCandidateListProps) {
  const { targetLanguage } = filters;
  const [draftLanguage, setDraftLanguage] = useState<SpeechLanguageCode>(targetLanguage ?? defaultTargetLanguage);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">会話候補</h2>
        <AppModal
          title="フィルター"
          size="sm"
          onOpenChange={(isOpen) => {
            if (isOpen) setDraftLanguage(targetLanguage ?? defaultTargetLanguage);
          }}
          trigger={(
            <AppButton variant="secondary" className="min-h-11 gap-2 px-3 text-sm font-semibold">
              <SlidersHorizontal aria-hidden="true" className="size-4 shrink-0" />
              フィルター
              {targetLanguage && (
                <span className="border-l border-button-border pl-2">{getSpeechLanguage(targetLanguage).name}</span>
              )}
            </AppButton>
          )}
          footer={(close) => (
            <>
              <AppButton variant="secondary" onPress={() => {
                onFiltersChange({ ...filters, targetLanguage: null });
                close();
              }}>
                すべての言語
              </AppButton>
              <AppButton onPress={() => {
                onFiltersChange({ ...filters, targetLanguage: draftLanguage });
                close();
              }}>
                適用
              </AppButton>
            </>
          )}
        >
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">翻訳先の言語</legend>
            <LanguageSelect value={draftLanguage} onChange={setDraftLanguage} />
          </fieldset>
        </AppModal>
      </div>

      <label className="relative block">
        <span className="sr-only">候補を検索</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-button-text/70" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="候補を検索"
          className="min-h-12 w-full rounded-button border border-button-border bg-button-surface py-2 pr-4 pl-11 text-base placeholder:text-button-text/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-button-text"
        />
      </label>

      {candidates.length > 0 ? (
        <ul aria-label="会話候補" className="space-y-2.5">
          {candidates.map((candidate) => (
            <li key={candidate.id}><StudyCandidateRow candidate={candidate} onSelect={onSelect} /></li>
          ))}
        </ul>
      ) : !loadState && (
        <p role="status" className="rounded-button border border-button-border bg-button-surface p-5 text-sm">
          {query.trim() || targetLanguage ? "条件に一致する候補はありません" : "会話候補はまだありません"}
        </p>
      )}

      {loadState && <StudyLoadStatus {...loadState} />}

      {hasMore && !loadState && (
        <div className="flex justify-center pt-2">
          <AppButton variant="secondary" isPending={isLoadingMore} onPress={onLoadMore}>
            {isLoadingMore ? "読み込み中…" : "さらに表示"}
          </AppButton>
        </div>
      )}
    </div>
  );
}
