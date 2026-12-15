import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { translationMessages } from "./translationMessages";
import { useEffect, useRef } from "react";
import { SpeechButton } from "@/common/components/ui/speech-button";
import { getCurrentTime } from "@/common/lib/utils";
import { useSpeech } from "@/features/tts/useSpeech";
import { SpeechPlaybackQueue } from "@/features/tts/speechPlayback";
import type { TranslationSegment } from "./translationStore";
import { FavoritePhraseButton } from "./FavoritePhraseButton";
import { MaskedTranslation } from "./MaskedTranslation";
import { TranslationSourceHint } from "./TranslationSourceHint";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";

type TranslationBubbleProps = {
  segment?: TranslationSegment;
  interimText?: string;
  languageCode?: SpeechLanguageCode;
};

const conversationSpeechQueue = new SpeechPlaybackQueue();

export function TranslationBubble({ segment, interimText, languageCode = "ja-JP" }: TranslationBubbleProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = translationMessages[locale];
  const { play, stop, status, error } = useSpeech(segment?.targetLanguage, undefined, conversationSpeechQueue);
  const text = segment?.text ?? interimText;
  const isSelf = (segment?.speaker ?? "self") === "self";
  const translation = segment?.translation?.trim() ?? "";
  const previousTranslationRef = useRef(translation);

  useEffect(() => {
    const previousTranslation = previousTranslationRef.current;
    previousTranslationRef.current = translation;

    if (
      !segment ||
      !isSelf ||
      !translation ||
      previousTranslation ||
      previousTranslation === translation
    ) {
      return;
    }

    void play(translation);
  }, [segment, isSelf, translation, play]);

  if (!text) return null;
  const maskWords = isSelf && !segment?.translationFailed && !segment?.maskPending
    ? segment?.maskWords : undefined;
  const sourceLanguage = segment?.languages?.sourceLanguage ?? languageCode;
  const displayLanguage = segment?.maskPending || !translation ? locale : segment?.targetLanguage;
  const displayText = segment?.translationFailed ? labels.failed
    : segment?.maskPending ? labels.translating
    : maskWords?.length && segment?.targetLanguage ? (
      <MaskedTranslation
        key={translation}
        text={translation}
        language={segment.targetLanguage}
        words={maskWords}
        revealLabel={labels.revealWord}
        hideLabel={labels.hideWord}
      />
    ) : segment?.translation || labels.translating;

  return (
    <div className={isSelf ? "ml-auto flex w-full max-w-[90%] items-end justify-end gap-2" : "mr-auto flex w-full max-w-[90%] items-end justify-start gap-2"}>
      {segment && (
        <time className={isSelf ? "mb-1 shrink-0 self-end whitespace-nowrap text-[10px] leading-none text-muted-foreground" : "order-2 mb-1 shrink-0 self-end whitespace-nowrap text-[10px] leading-none text-muted-foreground"}>
          {getCurrentTime(locale)}
        </time>
      )}

      <div className={isSelf ? "min-w-0 rounded-button rounded-br-sm border border-button-text/15 bg-primary/15 px-4 py-3 shadow-secondary" : "min-w-0 rounded-button rounded-bl-sm border border-button-border bg-button-surface px-4 py-3 shadow-secondary"}>
        <p lang={sourceLanguage} className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600 wrap-anywhere">
          {maskWords?.length && segment?.targetLanguage ? (
            <TranslationSourceHint
              text={text}
              words={maskWords}
              sourceLanguage={sourceLanguage}
              targetLanguage={segment.targetLanguage}
              hints={segment.sourceWordHints}
            />
          ) : text}
        </p>
        {segment && (
          <div className="mt-1 flex flex-col items-start gap-2">
            <p lang={displayLanguage} className="whitespace-pre-wrap text-lg font-bold leading-snug text-slate-900 wrap-anywhere">
              {displayText}
            </p>
            {translation && segment.targetLanguage && !segment.translationFailed && (
              <div className="flex w-full items-center justify-end">
                {isSelf && (
                  <SpeechButton text={translation} status={status} error={error} play={play} stop={stop} />
                )}
                <FavoritePhraseButton phrase={{
                  sourceText: text,
                  translatedText: translation,
                  sourceLanguage: segment.languages?.sourceLanguage ?? languageCode,
                  targetLanguage: segment.targetLanguage,
                }} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
