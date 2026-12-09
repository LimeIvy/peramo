import { create } from "zustand";
import { persist } from "zustand/middleware";

export type UiLocale = "ja" | "en";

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
    { name: "ui-locale-settings", partialize: (state) => ({ locale: state.locale }) },
  ),
);
