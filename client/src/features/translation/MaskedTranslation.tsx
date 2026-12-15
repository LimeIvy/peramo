import { useState } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { segmentWords } from "./translationPersistence";

type Props = {
  text: string;
  language: SpeechLanguageCode;
  words: readonly string[];
  revealLabel: string;
  hideLabel: string;
};

export function MaskedTranslation({ text, language, words, revealLabel, hideLabel }: Props) {
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(() => new Set());
  const eligible = new Set(words);
  return Array.from(segmentWords(text, language), ({ segment, index, isWordLike }) => {
    if (!isWordLike || !eligible.has(segment.normalize("NFC"))) {
      return segment;
    }
    const visible = revealed.has(index);
    return (
      <button
        key={index}
        type="button"
        aria-label={visible ? `${segment} · ${hideLabel}` : revealLabel}
        title={visible ? hideLabel : revealLabel}
        className={`cursor-pointer rounded-sm align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 ${visible ? "underline decoration-dotted underline-offset-4" : "inline-flex h-[0.85em] bg-slate-400/40 hover:bg-slate-400/65"}`}
        style={visible ? undefined : { width: `${Math.min(12, Math.max(2, [...segment].length))}ch` }}
        onClick={() => setRevealed((previous) => {
          const next = new Set(previous);
          if (!next.delete(index)) next.add(index);
          return next;
        })}
      >
        {visible ? segment : null}
      </button>
    );
  });
}
