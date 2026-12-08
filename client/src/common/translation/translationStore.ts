import { create } from "zustand";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";

export type TranslationSegment = {
  id: number;
  createdAt: number;
  text: string;
  translation: string;
  targetLanguage?: SpeechLanguageCode;
  translationFailed?: boolean;
  speaker: "self" | "other";
};

type TranslationStore = {
  segments: TranslationSegment[];
  addSegment: (text: string, speaker?: "self" | "other") => void;
  setTranslation: (id: number, translation: string, targetLanguage: SpeechLanguageCode) => void;
  setTranslationFailed: (id: number) => void;
  clear: () => void;
};

let nextSegmentId = 0;

export const useTranslationStore = create<TranslationStore>((set) => ({
  segments: [],
  addSegment: (text, speaker = "self") =>
    set((state) => ({
      segments: [
        ...state.segments,
        { id: ++nextSegmentId, text, translation: "", speaker, createdAt: Date.now() },
      ],
    })),
  setTranslation: (id, translation, targetLanguage) => set((state) => ({
    segments: state.segments.map((segment) =>
      segment.id === id ? { ...segment, translation, targetLanguage, translationFailed: false } : segment,
    ),
  })),
  setTranslationFailed: (id) => set((state) => ({
    segments: state.segments.map((segment) =>
      segment.id === id ? { ...segment, translationFailed: true } : segment,
    ),
  })),
  clear: () => set({ segments: [] }),
}));
