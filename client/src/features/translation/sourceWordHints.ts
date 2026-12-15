import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { translateText } from "./translationApi";
import { segmentWords } from "./translationPersistence";

export type SourceWordHint = { start: number; end: number };

const cache = new Map<string, Promise<string>>();
let queued = Promise.resolve();

function reverseTranslate(word: string, from: SpeechLanguageCode, to: SpeechLanguageCode) {
  if (from === to) return Promise.resolve(word);
  const key = JSON.stringify([from, to, word]);
  const existing = cache.get(key);
  if (existing) return existing;
  const result = queued.then(() => translateText({ text: word, sourceLanguage: from, targetLanguage: to }));
  queued = result.then(() => undefined, () => undefined);
  cache.set(key, result);
  void result.catch(() => { if (cache.get(key) === result) cache.delete(key); });
  if (cache.size > 256) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return result;
}

export async function findSourceWordHints(
  source: string,
  words: readonly string[],
  sourceLanguage: SpeechLanguageCode,
  targetLanguage: SpeechLanguageCode,
  signal: AbortSignal,
): Promise<SourceWordHint[]> {
  const tokens = [...segmentWords(source, sourceLanguage)].filter((token) => token.isWordLike);
  const normalize = (text: string) => text.normalize("NFC").toLocaleLowerCase(sourceLanguage);
  const hints: SourceWordHint[] = [];
  for (const word of words) {
    if (signal.aborted) break;
    const candidate = await reverseTranslate(word, targetLanguage, sourceLanguage).catch(() => "");
    const matches = tokens.filter((token) => normalize(token.segment) === normalize(candidate));
    if (matches.length !== 1) continue;
    const { index, segment } = matches[0];
    const end = index + segment.length;
    if (!hints.some((hint) => hint.start === index)) hints.push({ start: index, end });
  }
  return hints.sort((a, b) => a.start - b.start);
}
