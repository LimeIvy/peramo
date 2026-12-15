import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function readySetup() {
  const entries = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  });
  const { useUiLocaleStore } = await import("@/common/stores/uiLocaleStore");
  const { useLanguageStore } = await import("@/features/translation/languageStore");
  const { useInitialSetup, completeInitialSetup } = await import("./initialSetup");
  useInitialSetup.setState({
    models: { translation: { status: "ready" }, whisper: { status: "ready" }, zonos: { status: "ready" } },
  });
  return { useUiLocaleStore, useLanguageStore, completeInitialSetup };
}

test("uses the setup language as the first conversation source and keeps a different target", async () => {
  const { useUiLocaleStore, useLanguageStore, completeInitialSetup } = await readySetup();
  useUiLocaleStore.getState().setLocale("ko");
  completeInitialSetup();
  expect(useLanguageStore.getState()).toMatchObject({ sourceLanguage: "ko-KR", targetLanguage: "en-US" });

  useUiLocaleStore.getState().setLocale("de");
  completeInitialSetup();
  expect(useLanguageStore.getState().sourceLanguage).toBe("ko-KR");
});

test("uses Japanese as the initial target when English is also the default target", async () => {
  const { useUiLocaleStore, useLanguageStore, completeInitialSetup } = await readySetup();
  useUiLocaleStore.getState().setLocale("en");
  completeInitialSetup();
  expect(useLanguageStore.getState()).toMatchObject({ sourceLanguage: "en-US", targetLanguage: "ja-JP" });
});
