import { create } from "zustand";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { startMessagePersistence } from "./translationPersistence";
import type { SourceWordHint } from "./sourceWordHints";

type TranslationLanguages = {
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
};

export type TranslationSegment = {
  id: number;
  createdAt: number;
  text: string;
  translation: string;
  targetLanguage?: SpeechLanguageCode;
  translationFailed?: boolean;
  maskPending?: boolean;
  maskWords?: readonly string[];
  sourceWordHints?: readonly SourceWordHint[];
  speaker: "self" | "other";
  languages?: TranslationLanguages;
};

type TranslationStore = {
  segments: TranslationSegment[];
  addSegment: (text: string, speaker?: "self" | "other", languages?: TranslationLanguages) => void;
  setTranslation: (id: number, translation: string, targetLanguage: SpeechLanguageCode) => void;
  setTranslationFailed: (id: number) => void;
  clear: () => void;
};

let nextSegmentId = 0;
const pendingSaves = new Map<number, NonNullable<ReturnType<typeof startMessagePersistence>>>();

export const useTranslationStore = create<TranslationStore>((set, get) => ({
  segments: [],
  addSegment: (text, speaker = "self", languages) => {
    const id = ++nextSegmentId;
    const createdAt = Date.now();
    if (languages) {
      const save = startMessagePersistence({ ...languages, speaker, sourceText: text, createdAt });
      if (save) pendingSaves.set(id, save);
    }
    set((state) => ({
      segments: [
        ...state.segments,
        { id, text, translation: "", speaker, createdAt, languages },
      ],
    }));
  },
  setTranslation: (id, translation, targetLanguage) => {
    const segment = get().segments.find((item) => item.id === id);
    if (!segment || (segment.languages && (segment.languages.targetLanguage !== targetLanguage || segment.translation))) {
      return;
    }
    const save = pendingSaves.get(id);
    const maskPending = !!save && segment.speaker === "self";
    set((state) => ({
      segments: state.segments.map((item) =>
        item.id === id ? { ...item, translation, targetLanguage, translationFailed: false, ...(maskPending && { maskPending }) } : item,
      ),
    }));
    pendingSaves.delete(id);
    void save?.saveTranslation(translation).then((maskWords) => {
      if (!maskPending || !get().segments.some((item) => item.id === id)) return;
      set((state) => ({
        segments: state.segments.map((item) =>
          item.id === id ? { ...item, maskPending: false, maskWords } : item,
        ),
      }));
    });
  },
  setTranslationFailed: (id) => {
    const segment = get().segments.find((item) => item.id === id);
    if (!segment || (segment.languages && (segment.translation || segment.translationFailed))) return;
    set((state) => ({
      segments: state.segments.map((item) =>
        item.id === id ? { ...item, translationFailed: true } : item,
      ),
    }));
    const save = pendingSaves.get(id);
    pendingSaves.delete(id);
    void save?.markTranslationFailed();
  },
  clear: () => {
    pendingSaves.clear();
    set({ segments: [] });
  },
}));
