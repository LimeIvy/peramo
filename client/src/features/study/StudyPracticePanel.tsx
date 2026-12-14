import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { studyMessages } from "./studyMessages";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import AppButton from "@/common/components/ui/button";
import { speechLanguageName } from "@/common/data/speechLanguages";
import type { StudyCandidate } from "./StudyCandidateRow";
import { StudyLoadStatus, type StudyLoadState } from "./StudyLoadStatus";
import { FavoritePhraseButton } from "@/features/translation/FavoritePhraseButton";

export type StudyPhrase = StudyCandidate & {
  readings?: {
    language: string;
    spans: readonly { start: number; end: number; reading: string }[];
  };
};

export type StudyPracticePanelProps = {
  onBack: () => void;
  phrase?: StudyPhrase;
  audio?: ReactNode;
  loadState?: StudyLoadState;
};

function renderTranslation({ translatedText, readings }: StudyPhrase) {
  if (!readings) return translatedText;

  const parts: ReactNode[] = [];
  let offset = 0;
  // Offsets are UTF-16 positions in the original translation, in reading order.
  for (const { start, end, reading } of readings.spans) {
    if (start < offset || end <= start || end > translatedText.length) continue;
    parts.push(translatedText.slice(offset, start));
    parts.push(
      <ruby key={start}>
        {translatedText.slice(start, end)}
        <rt lang={readings.language} className="px-0.5 text-xs leading-normal font-medium text-button-text/80 sm:text-sm">
          {reading}
        </rt>
      </ruby>,
    );
    offset = end;
  }
  parts.push(translatedText.slice(offset));
  return parts;
}

export function StudyPracticePanel({ phrase, audio, onBack, loadState }: StudyPracticePanelProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = studyMessages[locale];
  return (
    <div className="space-y-5">
      <div>
        <AppButton onPress={onBack} className="gap-2">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {labels.back}
        </AppButton>
      </div>
      <h2 className="text-lg font-bold">{labels.practice}</h2>

      {phrase ? (
        <div className="space-y-5 rounded-button border border-button-border bg-button-surface p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-button-text/75">{speechLanguageName(phrase.targetLanguage, locale)}</p>
              <FavoritePhraseButton key={phrase.id} phrase={phrase} />
            </div>
            <p lang={phrase.targetLanguage} className="mt-2 wrap-anywhere text-2xl leading-[1.9] font-bold sm:text-3xl">
              {renderTranslation(phrase)}
            </p>
          </div>
          <div className="border-t border-button-border pt-4">
            <p className="text-sm font-semibold text-button-text/75">{labels.original}</p>
            <p lang={phrase.sourceLanguage} className="mt-1 wrap-anywhere leading-relaxed">{phrase.sourceText}</p>
          </div>
          {audio}
        </div>
      ) : loadState && <StudyLoadStatus {...loadState} />}
    </div>
  );
}
