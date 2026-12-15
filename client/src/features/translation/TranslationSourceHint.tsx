import { Fragment, useEffect, useState } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { findSourceWordHints, type SourceWordHint } from "./sourceWordHints";

type Props = {
  text: string;
  words: readonly string[];
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
  hints?: readonly SourceWordHint[];
};

export function TranslationSourceHint({ text, words, sourceLanguage, targetLanguage, hints }: Props) {
  const [found, setFound] = useState<readonly SourceWordHint[]>([]);
  useEffect(() => {
    if (hints) return;
    const controller = new AbortController();
    void findSourceWordHints(text, words, sourceLanguage, targetLanguage, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setFound(result); });
    return () => controller.abort();
  }, [hints, text, words, sourceLanguage, targetLanguage]);

  const ranges = hints ?? found;
  return (
    <>
      {ranges.map(({ start, end }, index) => (
        <Fragment key={start}>
          {text.slice(ranges[index - 1]?.end ?? 0, start)}
          <span className="underline decoration-slate-500 underline-offset-4">{text.slice(start, end)}</span>
        </Fragment>
      ))}
      {text.slice(ranges.at(-1)?.end ?? 0)}
    </>
  );
}
