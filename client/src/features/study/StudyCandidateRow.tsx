import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { ChevronRight } from "lucide-react";
import { speechLanguageName, type SpeechLanguageCode } from "@/common/data/speechLanguages";
import { FavoritePhraseButton } from "@/features/translation/FavoritePhraseButton";

export type StudyCandidate = {
  id: string;
  sourceText: string;
  sourcePreview?: string;
  translatedText: string;
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
};

export type StudyCandidateRowProps = {
  candidate: StudyCandidate;
  onSelect: (id: string) => void;
};

export function StudyCandidateRow({ candidate, onSelect }: StudyCandidateRowProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  return (
    <div className="flex items-center rounded-button border border-button-border bg-button-surface pr-3 transition-[border-color,box-shadow] hover:border-button-text/30 hover:shadow-sm motion-reduce:transition-none">
      <button
        type="button"
        className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-button p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-button-text"
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          onSelect(candidate.id);
        }}
      >
        <span className="min-w-0 flex-1">
          <span lang={candidate.sourceLanguage} className="block wrap-anywhere leading-relaxed font-semibold">
            {candidate.sourcePreview ?? candidate.sourceText}
          </span>
          <span className="mt-1 block text-sm text-button-text/75">{speechLanguageName(candidate.targetLanguage, locale)}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-button-text/70 group-hover:text-button-text motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
      </button>
      <FavoritePhraseButton phrase={candidate} />
    </div>
  );
}
