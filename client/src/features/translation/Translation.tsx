import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { translationMessages } from "./translationMessages";
import { useEffect, useRef } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { TranslationBubble } from "./TranslationBubble";
import { useTranslationStore } from "./translationStore";
import { useTranslation } from "./useTranslation";
import { favoriteKey } from "./translationFavorites";

type Props = {
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
  interimText: string;
};

// Translation results still belong to their segments when the conversation screen is unmounted.
const translating = new Map<number, Pick<Props, "sourceLanguage" | "targetLanguage">>();

export function Translation({ sourceLanguage, targetLanguage, interimText }: Props) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = translationMessages[locale];
  const segments = useTranslationStore((state) => state.segments);
  const setTranslation = useTranslationStore((state) => state.setTranslation);
  const setTranslationFailed = useTranslationStore((state) => state.setTranslationFailed);
  const { mutateAsync } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      // Only the scroll container is reversed so its bottom stays anchored as the composer grows.
      scrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [segments, interimText]);

  useEffect(() => {
    for (const { id, text, translation, translationFailed, languages } of segments) {
      if (!text || translation || translationFailed) continue;
      const request = languages ?? { sourceLanguage, targetLanguage };
      const previous = translating.get(id);
      if (previous?.sourceLanguage === request.sourceLanguage && previous.targetLanguage === request.targetLanguage) continue;

      translating.set(id, request);

      void (async () => {
        try {
          const result = await mutateAsync({ text, ...request });
          if (translating.get(id) !== request) return;
          if (result) setTranslation(id, result, request.targetLanguage);
          else setTranslationFailed(id);
        } catch {
          if (translating.get(id) === request) setTranslationFailed(id);
        } finally {
          if (translating.get(id) === request) translating.delete(id);
        }
      })();
    }
  }, [segments, sourceLanguage, targetLanguage, setTranslation, setTranslationFailed, mutateAsync]);

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col">
      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto scrollbar-thin px-1 py-4 sm:px-3">
        <div className="flex min-h-full shrink-0 flex-col justify-end gap-4">
          {!segments.length && !interimText && (
            <p className="my-auto text-center text-sm text-muted-foreground">{labels.placeholder}</p>
          )}
          {segments.map((segment) => (
            <TranslationBubble key={favoriteKey(segment)} segment={segment} languageCode={sourceLanguage} />
          ))}
          {interimText && <TranslationBubble interimText={interimText} languageCode={sourceLanguage} />}
        </div>
      </div>
    </div>
  );
}
