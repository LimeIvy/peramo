import { create } from "zustand";
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { TranslationSegment } from "./translationStore";
import { speechLanguages, type SpeechLanguageCode } from "@/common/data/speechLanguages";

const storageKey = "peramo.translationFavorites";
const desktop = isTauri();
const languageCodes = new Set(speechLanguages.map(({ code }) => code));

export type FavoritePhrase = {
  sourceText: string;
  translatedText: string;
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
};

function readFavorites(): FavoritePhrase[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((item) => {
      const sourceText = item?.sourceText ?? item?.text;
      const translatedText = item?.translatedText ?? item?.translation;
      const sourceLanguage = item?.sourceLanguage ?? item?.languages?.sourceLanguage;
      const targetLanguage = item?.targetLanguage ?? item?.languages?.targetLanguage;
      return typeof sourceText === "string" && sourceText.trim()
        && typeof translatedText === "string" && translatedText.trim()
        && languageCodes.has(sourceLanguage) && languageCodes.has(targetLanguage)
        ? [{ sourceText, translatedText, sourceLanguage, targetLanguage }]
        : [];
    });
  } catch {
    return [];
  }
}

export function favoriteKey({ id, createdAt }: TranslationSegment) {
  return `${createdAt}:${id}`;
}

export function sameFavorite(a: FavoritePhrase, b: FavoritePhrase) {
  return a.sourceLanguage === b.sourceLanguage && a.targetLanguage === b.targetLanguage
    && a.sourceText.trim() === b.sourceText.trim() && a.translatedText.trim() === b.translatedText.trim();
}

let loading: Promise<void> | undefined;

export const useTranslationFavorites = create<{
  favorites: FavoritePhrase[];
  load: () => Promise<void>;
  toggle: (phrase: FavoritePhrase) => Promise<void>;
}>((set, get) => ({
  favorites: readFavorites(),
  load: async () => {
    if (!desktop) return;
    loading ??= (async () => {
      const legacy = readFavorites();
      const favorites = await invoke<FavoritePhrase[]>("load_study_phrases", { legacy });
      set({ favorites });
      if (legacy.length) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // The DB has already saved the imported phrases.
        }
      }
    })().catch((error) => {
      loading = undefined;
      throw error;
    });
    await loading;
  },
  toggle: async ({ sourceText, translatedText, sourceLanguage, targetLanguage }) => {
    const phrase = { sourceText, translatedText, sourceLanguage, targetLanguage };
    await get().load();
    const saved = !get().favorites.some((item) => sameFavorite(item, phrase));
    if (desktop) await invoke("set_study_phrase", { phrase, saved });
    set(({ favorites }) => {
      const remaining = favorites.filter((item) => !sameFavorite(item, phrase));
      const next = saved ? [...remaining, phrase] : remaining;
      if (!desktop) localStorage.setItem(storageKey, JSON.stringify(next));
      return { favorites: next };
    });
  },
}));
