import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { studyMessages } from "./studyMessages";
import { Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import LanguageSelect from "@/common/components/LanguageSelect";
import AppButton from "@/common/components/ui/button";
import AppModal from "@/common/components/ui/modal";
import { speechLanguageName, speechLanguages, type SpeechLanguageCode } from "@/common/data/speechLanguages";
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
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = studyMessages[locale];
  const { targetLanguage } = filters;
  const [draftLanguage, setDraftLanguage] = useState<SpeechLanguageCode>(targetLanguage ?? defaultTargetLanguage);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{labels.candidates}</h2>
        <AppModal
          title={labels.filter}
          size="sm"
          onOpenChange={(isOpen) => {
            if (isOpen) setDraftLanguage(targetLanguage ?? defaultTargetLanguage);
          }}
          trigger={(
            <AppButton variant="secondary" className="min-h-11 gap-2 px-3 text-sm font-semibold">
              <SlidersHorizontal aria-hidden="true" className="size-4 shrink-0" />
              {labels.filter}
              {targetLanguage && (
                <span className="border-l border-button-border pl-2">{speechLanguageName(targetLanguage, locale)}</span>
              )}
            </AppButton>
          )}
          footer={(close) => (
            <>
              <AppButton variant="secondary" onPress={() => {
                onFiltersChange({ ...filters, targetLanguage: null });
                close();
              }}>
                {labels.allLanguages}
              </AppButton>
              <AppButton onPress={() => {
                onFiltersChange({ ...filters, targetLanguage: draftLanguage });
                close();
              }}>
                {labels.apply}
              </AppButton>
            </>
          )}
        >
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{labels.targetLanguage}</legend>
            <LanguageSelect value={draftLanguage} onChange={setDraftLanguage} />
          </fieldset>
        </AppModal>
      </div>

      <label className="relative block">
        <span className="sr-only">{labels.search}</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-button-text/70" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={labels.search}
          className="min-h-12 w-full rounded-button border border-button-border bg-button-surface py-2 pr-4 pl-11 text-base placeholder:text-button-text/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-button-text"
        />
      </label>

      {candidates.length > 0 ? (
        <ul aria-label={labels.candidates} className="space-y-2.5">
          {candidates.map((candidate) => (
            <li key={candidate.id}><StudyCandidateRow candidate={candidate} onSelect={onSelect} /></li>
          ))}
        </ul>
      ) : !loadState && (
        <p role="status" className="rounded-button border border-button-border bg-button-surface p-5 text-sm">
          {query.trim() || targetLanguage ? labels.noResults : labels.empty}
        </p>
      )}

      {loadState && <StudyLoadStatus {...loadState} />}

      {hasMore && !loadState && (
        <div className="flex justify-center pt-2">
          <AppButton variant="secondary" isPending={isLoadingMore} onPress={onLoadMore}>
            {isLoadingMore ? labels.loading : labels.more}
          </AppButton>
        </div>
      )}
    </div>
  );
}
