import { invoke, isTauri } from "@tauri-apps/api/core";
import { z } from "zod";
import { speechLanguages, type SpeechLanguageCode } from "@/common/data/speechLanguages";

const languageCodeSchema = z.enum(speechLanguages.map(({ code }) => code));
const nonBlankText = z.string().refine((text) => text.trim().length > 0);
const messageId = z.uuidv4();

const originalMessageSchema = z.strictObject({
  id: messageId,
  speaker: z.enum(["self", "other"]),
  sourceLanguage: languageCodeSchema,
  sourceText: nonBlankText,
  targetLanguage: languageCodeSchema,
  createdAt: z.int().nonnegative(),
});

const translationSchema = z.strictObject({
  messageId,
  expectedTranslation: z.strictObject({
    translatedText: nonBlankText.nullable(),
    correctedSourceText: nonBlankText.nullable(),
  }),
  translatedText: nonBlankText,
  correctedSourceText: nonBlankText.nullable(),
  originalMessage: originalMessageSchema.optional(),
});

const wordsSchema = z.strictObject({
  messageId,
  translatedText: nonBlankText,
  words: z.array(nonBlankText),
});

const failedTranslationSchema = z.strictObject({ messageId });

const persistenceErrorSchema = z.object({
  code: z.enum([
    "busy",
    "storage_full",
    "storage_unavailable",
    "message_not_found",
    "stale_translation",
    "invalid_input",
    "internal",
  ]),
});

type OriginalMessageInput = Omit<z.input<typeof originalMessageSchema>, "id">;

function logSaveFailure(command: string, error: unknown) {
  const result = persistenceErrorSchema.safeParse(error);
  const code = result.success ? result.data.code : error instanceof z.ZodError ? "invalid_input" : "unexpected_error";
  console.warn(`Conversation persistence (${command}): ${code}`);
}

export function segmentWords(text: string, language: SpeechLanguageCode) {
  return new Intl.Segmenter(language, { granularity: "word" }).segment(text);
}

function splitWords(text: string, language: SpeechLanguageCode): string[] {
  const words = new Set<string>();
  for (const { segment, isWordLike } of segmentWords(text, language)) {
    if (isWordLike) {
      words.add(segment.normalize("NFC"));
    }
  }
  return [...words];
}

export function startMessagePersistence(input: OriginalMessageInput) {
  if (!isTauri()) return;

  const parsed = originalMessageSchema.safeParse({ ...input, id: globalThis.crypto?.randomUUID?.() });
  if (!parsed.success) {
    logSaveFailure("save_message", parsed.error);
    return;
  }
  const original = parsed.data;

  const saveOriginal = async () => {
    try {
      await invoke<void>("save_message", { input: original });
      return true;
    } catch (error) {
      logSaveFailure("save_message", error);
      return false;
    }
  };
  const originalSaved = saveOriginal();

  return {
    async saveTranslation(translatedText: string): Promise<string[]> {
      try {
        const saved = await originalSaved;
        await invoke<void>("save_message_translation", {
          input: translationSchema.parse({
            messageId: original.id,
            expectedTranslation: { translatedText: null, correctedSourceText: null },
            translatedText,
            correctedSourceText: null,
            ...(!saved && { originalMessage: original }),
          }),
        });
      } catch (error) {
        logSaveFailure("save_message_translation", error);
        return [];
      }

      if (original.speaker !== "self") return [];
      try {
        const eligible = await invoke<string[]>("save_message_words", {
          input: wordsSchema.parse({
            messageId: original.id,
            translatedText,
            words: splitWords(translatedText, original.targetLanguage),
          }),
        });
        return eligible ?? [];
      } catch (error) {
        // The saved translation stays available to the unindexed-message API.
        logSaveFailure("save_message_words", error);
        return [];
      }
    },
    async markTranslationFailed() {
      if (!(await originalSaved) && !(await saveOriginal())) return;
      try {
        await invoke<void>("mark_message_translation_failed", {
          input: failedTranslationSchema.parse({ messageId: original.id }),
        });
      } catch (error) {
        logSaveFailure("mark_message_translation_failed", error);
      }
    },
  };
}
