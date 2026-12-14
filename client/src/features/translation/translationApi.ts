import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { translationMessages } from "./translationMessages";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getSpeechLanguage, type SpeechLanguageCode } from "@/common/data/speechLanguages";

export type TranslateInput = {
  text: string;
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
};

type TranslationResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
};


export async function translateText({ text, targetLanguage }: TranslateInput) {
  const plamoLanguage = getSpeechLanguage(targetLanguage).plamo;
  const apiUrl = isTauri()
    ? await invoke<string>("get_translation_server_url")
    : "http://127.0.0.1:8080";
  const response = await fetch(`${apiUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: [{
        role: "user",
        content: [
          "<|plamo:tag|>dataset<|plamo:msg|>translation",
          `<|plamo:tag|>input<|plamo:msg|>${text}`,
          `<|plamo:tag|>output<|plamo:key|>lang<|plamo:val|>${plamoLanguage}`,
          "<|plamo:key|>form<|plamo:val|>plain<|plamo:msg|>",
        ].join(""),
      }],
      temperature: 0,
      stream: false,
    }),
  });

  const data = (await response.json()) as TranslationResponse;
  if (!response.ok) throw new Error(data.error?.message ?? translationMessages[useUiLocaleStore.getState().locale].failed);
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}
