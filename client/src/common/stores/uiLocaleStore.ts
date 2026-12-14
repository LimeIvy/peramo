import { create } from "zustand";
import { persist } from "zustand/middleware";

const languageNames = {
  ja: "日本語", en: "English", zh: "简体中文", ko: "한국어", de: "Deutsch",
  es: "Español", fr: "Français", it: "Italiano", ru: "Русский",
} as const;

export type UiLocale = keyof typeof languageNames;
export const uiLanguages = (Object.keys(languageNames) as UiLocale[]).map((id) => ({
  id, name: languageNames[id],
}));

type Translations = readonly [
  ja: string, en: string, zh: string, ko: string, de: string,
  es: string, fr: string, it: string, ru: string,
];

export function defineMessages<Key extends string>(rows: Record<Key, Translations>) {
  return Object.fromEntries(uiLanguages.map(({ id }, index) => [
    id, Object.fromEntries((Object.keys(rows) as Key[]).map((key) => [key, rows[key][index]])),
  ])) as Record<UiLocale, Record<Key, string>>;
}

function isLocale(value: unknown): value is UiLocale {
  return typeof value === "string" && Object.hasOwn(languageNames, value);
}

type UiLocaleStore = {
  locale: UiLocale;
  setLocale: (locale: UiLocale) => void;
};

export const useUiLocaleStore = create<UiLocaleStore>()(
  persist(
    (set) => ({
      locale: "ja",
      setLocale: (locale) => set({ locale }),
    }),
    {
      name: "ui-locale-settings",
      partialize: (state) => ({ locale: state.locale }),
      merge: (saved, current) => {
        const locale = (saved as { locale?: unknown } | null)?.locale;
        return isLocale(locale) ? { ...current, locale } : current;
      },
    },
  ),
);
