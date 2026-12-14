import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { translationMessages } from "./translationMessages";
import { useEffect, useRef } from "react";
import { SpeechButton } from "@/common/components/ui/speech-button";
import { getCurrentTime } from "@/common/lib/utils";
import { useSpeech } from "@/features/tts/useSpeech";
import { SpeechPlaybackQueue } from "@/features/tts/speechPlayback";
import type { TranslationSegment } from "./translationStore";

type TranslationBubbleProps = {
  segment?: TranslationSegment;
  interimText?: string;
  languageCode?: string;
};

const conversationSpeechQueue = new SpeechPlaybackQueue();

export function TranslationBubble({ segment, interimText, languageCode = "ja" }: TranslationBubbleProps) {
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

  return (
    <div className={isSelf ? "ml-auto flex w-full max-w-[90%] items-end justify-end gap-2" : "mr-auto flex w-full max-w-[90%] items-end justify-start gap-2"}>
      {segment && (
        <time className={isSelf ? "mb-1 shrink-0 self-end whitespace-nowrap text-[10px] leading-none text-muted-foreground" : "order-2 mb-1 shrink-0 self-end whitespace-nowrap text-[10px] leading-none text-muted-foreground"}>
          {getCurrentTime(locale)}
        </time>
      )}

      <div className={isSelf ? "min-w-0 rounded-xl border border-blue-100 bg-secondary px-4 py-3" : "min-w-0 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3"}>
        <p lang={segment?.languages?.sourceLanguage ?? languageCode} className="whitespace-pre-wrap text-sm leading-relaxed text-slate-500 wrap-anywhere">{text}</p>
        {segment && (
          <div className="mt-1 flex flex-col items-start gap-2">
            <p lang={translation ? segment.targetLanguage : locale} className="whitespace-pre-wrap text-lg font-bold leading-snug text-slate-900 wrap-anywhere">
              {segment.translationFailed ? labels.failed : segment.translation || labels.translating}
            </p>
            {isSelf && (
              <SpeechButton
                text={translation}
                status={status}
                error={error}
                play={play}
                stop={stop}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
