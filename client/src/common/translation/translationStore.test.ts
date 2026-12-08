import { beforeEach, expect, it } from "vitest";
import { useTranslationStore } from "./translationStore";

beforeEach(() => useTranslationStore.getState().clear());

it("stores the language of each translated result with its text", () => {
  const { addSegment, setTranslation } = useTranslationStore.getState();
  addSegment("おはよう");
  addSegment("こんばんは");
  const [first, second] = useTranslationStore.getState().segments;
  expect(first.targetLanguage).toBeUndefined();

  setTranslation(first.id, "Good morning", "en-US");
  setTranslation(second.id, "안녕하세요", "ko-KR");

  expect(useTranslationStore.getState().segments).toMatchObject([
    { translation: "Good morning", targetLanguage: "en-US" },
    { translation: "안녕하세요", targetLanguage: "ko-KR" },
  ]);
});

it("does not attach an old result to a new entry after clearing history", () => {
  const { addSegment, clear, setTranslation } = useTranslationStore.getState();
  addSegment("おはよう");
  const [old] = useTranslationStore.getState().segments;
  clear();
  addSegment("おはよう");
  expect(useTranslationStore.getState().segments[0].id).not.toBe(old.id);

  setTranslation(old.id, "Good morning", "en-US");

  expect(useTranslationStore.getState().segments[0]).toMatchObject({ translation: "" });
  expect(useTranslationStore.getState().segments[0].targetLanguage).toBeUndefined();
});
