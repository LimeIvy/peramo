import { useEffect, useRef } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { TranslationBubble } from "./TranslationBubble";
import { useTranslationStore } from "./translationStore";
import { useTranslation } from "./useTranslation";

type Props = {
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
  interimText: string;
};

// Translation results still belong to their segments when the conversation screen is unmounted.
const translating = new Map<number, Pick<Props, "sourceLanguage" | "targetLanguage">>();

export function Translation({ sourceLanguage, targetLanguage, interimText }: Props) {
  const segments = useTranslationStore((state) => state.segments);
  const setTranslation = useTranslationStore((state) => state.setTranslation);
  const setTranslationFailed = useTranslationStore((state) => state.setTranslationFailed);
  const { mutateAsync } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const container = scrollRef.current;
      container?.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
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
          if (!result) throw new Error("翻訳結果が空です。");
          if (translating.get(id) === request) setTranslation(id, result, request.targetLanguage);
        } catch {
          if (translating.get(id) === request) setTranslationFailed(id);
        } finally {
          if (translating.get(id) === request) translating.delete(id);
        }
      })();
    }
  }, [segments, sourceLanguage, targetLanguage, setTranslation, setTranslationFailed, mutateAsync]);

  return (
    <div ref={scrollRef} className="mx-auto h-120 w-100 max-w-full overflow-y-auto rounded-2xl p-4">
      <div className="flex min-h-full flex-col justify-end gap-4">
        {!segments.length && !interimText && <p className="my-auto text-center text-sm text-muted-foreground">翻訳結果がここに表示されます</p>}
        {segments.map((segment) => (
          <TranslationBubble key={segment.id} segment={segment} languageCode={sourceLanguage} />
        ))}
        {interimText && <TranslationBubble interimText={interimText} languageCode={sourceLanguage} />}
      </div>
    </div>
  );
}
