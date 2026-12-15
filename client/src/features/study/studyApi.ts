import { invoke } from "@tauri-apps/api/core";
import { z } from "zod";
import { speechLanguages, type SpeechLanguageCode } from "@/common/data/speechLanguages";

const languageCode = z.enum(speechLanguages.map(({ code }) => code));
const messageId = z.uuidv4();

const cursorSchema = z.object({
  id: messageId,
  createdAt: z.int().nonnegative(),
});

export type StudyCursor = z.infer<typeof cursorSchema>;

const pageSchema = z.object({
  items: z.array(z.object({
    id: messageId,
    sourcePreview: z.string(),
    sourceText: z.string(),
    translatedText: z.string().min(1),
    sourceLanguage: languageCode,
    targetLanguage: languageCode,
  })),
  nextCursor: cursorSchema.nullable(),
});

const practiceMessageSchema = z.object({
  id: messageId,
  speaker: z.enum(["self", "other"]),
  sourceLanguage: languageCode,
  sourceText: z.string(),
  targetLanguage: languageCode,
  translatedText: z.string().min(1),
  translationStatus: z.literal("ready"),
});

export async function listStudyMessages(input: {
  query: string;
  targetLanguage: SpeechLanguageCode | null;
  cursor: StudyCursor | null;
  createdFrom?: number;
  createdBefore?: number;
  favoritesOnly?: boolean;
}) {
  const response = await invoke<unknown>("list_study_messages", { input });
  return pageSchema.parse(response);
}

export async function getStudyMessage(id: string) {
  const response = await invoke<unknown>("get_study_message", { input: { messageId: id } });
  return practiceMessageSchema.parse(response);
}
