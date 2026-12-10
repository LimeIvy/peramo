import { invoke, isTauri } from "@tauri-apps/api/core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useTranslationStore } from "./translationStore";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), isTauri: vi.fn() }));

const languages = { sourceLanguage: "ja-JP", targetLanguage: "zh-CN" } as const;
const invokeMock = vi.mocked(invoke);

beforeEach(() => {
  useTranslationStore.getState().clear();
  invokeMock.mockReset().mockResolvedValue(undefined);
  vi.mocked(isTauri).mockReturnValue(true);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shows the translation immediately and then saves the original, translation, and unique words under the same ID", async () => {
  let finishOriginal!: () => void;
  invokeMock.mockImplementationOnce(() => new Promise<void>((resolve) => {
    finishOriginal = resolve;
  }));
  const { addSegment, setTranslation } = useTranslationStore.getState();
  addSegment("  明日、また会おう  ", "self", languages);
  const [segment] = useTranslationStore.getState().segments;
  expect(invokeMock).toHaveBeenCalledWith("save_message", {
    input: {
      id: expect.stringMatching(/^[\da-f-]{36}$/i),
      speaker: "self",
      sourceText: "  明日、また会おう  ",
      ...languages,
      createdAt: segment.createdAt,
    },
  });
  const { input: original } = invokeMock.mock.calls[0][1] as { input: { id: string } };
  const translatedText = "明天，明天见！";
  setTranslation(segment.id, translatedText, "zh-CN");
  expect(useTranslationStore.getState().segments[0].translation).toBe(translatedText);
  expect(invokeMock.mock.calls).toHaveLength(1);
  finishOriginal();
  await vi.waitFor(() => expect(invokeMock.mock.calls).toEqual([
    ["save_message", { input: original }],
    ["save_message_translation", { input: {
      messageId: original.id,
      expectedTranslation: { translatedText: null, correctedSourceText: null },
      translatedText,
      correctedSourceText: null,
    } }],
    ["save_message_words", { input: { messageId: original.id, translatedText, words: ["明天", "见"] } }],
  ]));
});

it("sends the original payload again with the translation when the first write failed", async () => {
  invokeMock.mockRejectedValueOnce({ code: "storage_unavailable" });
  const { addSegment, setTranslation } = useTranslationStore.getState();
  addSegment("原文", "self", languages);
  const [segment] = useTranslationStore.getState().segments;
  setTranslation(segment.id, "明天见", "zh-CN");
  await vi.waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(3));
  expect(invokeMock.mock.calls[1]).toEqual([
    "save_message_translation",
    { input: expect.objectContaining({ originalMessage: expect.objectContaining({
      sourceText: "原文", ...languages,
    }) }) },
  ]);
});

it("does not index an older or repeated completion after accepting a translation", async () => {
  const { addSegment, setTranslation } = useTranslationStore.getState();
  addSegment("原文", "self", languages);
  const [segment] = useTranslationStore.getState().segments;
  setTranslation(segment.id, "wrong language", "en-US");
  expect(useTranslationStore.getState().segments[0].translation).toBe("");
  setTranslation(segment.id, "明天见", "zh-CN");
  setTranslation(segment.id, "明天见", "zh-CN");
  await vi.waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(3));
  expect(invokeMock.mock.calls.at(-1)?.[0]).toBe("save_message_words");
});

it("retains the displayed translation when saving the translated text fails", async () => {
  invokeMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce({ code: "storage_full" });
  const { addSegment, setTranslation } = useTranslationStore.getState();
  addSegment("原文", "self", languages);
  const [segment] = useTranslationStore.getState().segments;
  setTranslation(segment.id, "明天见", "zh-CN");
  await vi.waitFor(() => expect(console.warn).toHaveBeenCalled());
  expect(useTranslationStore.getState().segments[0].translation).toBe("明天见");
  expect(invokeMock.mock.calls.map(([command]) => command)).toEqual(["save_message", "save_message_translation"]);
});

it("keeps the saved translation when indexing fails and logs only the error code", async () => {
  invokeMock
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce({ code: "storage_full", details: "sensitive text" });
  const { addSegment, setTranslation } = useTranslationStore.getState();
  addSegment("原文", "self", languages);
  const [segment] = useTranslationStore.getState().segments;
  setTranslation(segment.id, "明天见", "zh-CN");
  await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith("Conversation persistence (save_message_words): storage_full"));
  expect(useTranslationStore.getState().segments[0].translation).toBe("明天见");
  expect(invokeMock.mock.calls.map(([command]) => command)).toEqual([
    "save_message", "save_message_translation", "save_message_words",
  ]);
});

it("saves the other speaker's translation and records a failed translation without counting either", async () => {
  const { addSegment, setTranslation, setTranslationFailed } = useTranslationStore.getState();
  addSegment("相手の原文", "other", languages);
  addSegment("失敗した原文", "self", languages);
  const [other, failed] = useTranslationStore.getState().segments;
  setTranslation(other.id, "明天见", "zh-CN");
  setTranslationFailed(failed.id);
  await vi.waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(4));
  expect(invokeMock).toHaveBeenCalledWith("mark_message_translation_failed", {
    input: { messageId: expect.any(String) },
  });
  expect(invokeMock.mock.calls.map(([command]) => command)).not.toContain("save_message_words");
});

it("does not invoke the Tauri API for invalid language codes or in the web app", () => {
  const { addSegment } = useTranslationStore.getState();
  addSegment("原文", "self", { ...languages, sourceLanguage: "unknown" as "ja-JP" });
  expect(invokeMock).not.toHaveBeenCalled();
  expect(console.warn).toHaveBeenCalled();
  vi.mocked(isTauri).mockReturnValue(false);
  addSegment("Web", "self", languages);
  expect(invokeMock).not.toHaveBeenCalled();
});

it("allows translation to proceed when UUID generation is unavailable", () => {
  vi.stubGlobal("crypto", {});
  const { addSegment, setTranslation } = useTranslationStore.getState();
  addSegment("原文", "self", languages);
  const [segment] = useTranslationStore.getState().segments;
  setTranslation(segment.id, "明天见", "zh-CN");
  expect(useTranslationStore.getState().segments[0].translation).toBe("明天见");
  expect(invokeMock).not.toHaveBeenCalled();
});
