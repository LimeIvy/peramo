import type { MessageLocale } from "@/common/stores/uiLocaleStore";

export const speechLanguages = [
  { code: "zh-CN", name: "中国語", flag: "/flags/cn.png", whisper: "zh", plamo: "zh", zonos: "cmn" },
  { code: "en-US", name: "英語", flag: "/flags/us.png", whisper: "en", plamo: "en", zonos: "en_us" },
  { code: "ja-JP", name: "日本語", flag: "/flags/jp.png", whisper: "ja", plamo: "ja", zonos: "ja" },
  { code: "ko-KR", name: "韓国語", flag: "/flags/kr.png", whisper: "ko", plamo: "ko", zonos: "ko" },
  { code: "de-DE", name: "ドイツ語", flag: "/flags/de.png", whisper: "de", plamo: "de", zonos: "de" },
  { code: "es-ES", name: "スペイン語", flag: "/flags/es.png", whisper: "es", plamo: "es", zonos: "es" },
  { code: "fr-FR", name: "フランス語", flag: "/flags/fr.png", whisper: "fr", plamo: "fr", zonos: "fr_fr" },
  { code: "it-IT", name: "イタリア語", flag: "/flags/it.png", whisper: "it", plamo: "it", zonos: "it" },
  { code: "ru-RU", name: "ロシア語", flag: "/flags/ru.png", whisper: "ru", plamo: "ru", zonos: "ru" },
] as const;

export type SpeechLanguage = (typeof speechLanguages)[number];
export type SpeechLanguageCode = SpeechLanguage["code"];

export function speechLanguageName(code: SpeechLanguageCode, locale: MessageLocale): string {
  const names = new Intl.DisplayNames(locale, { type: "language" });
  return names.of(code.split("-")[0]) ?? code;
}

export function getSpeechLanguage(code: SpeechLanguageCode): SpeechLanguage {
  const language = speechLanguages.find((item) => item.code === code);
  if (!language) throw new Error(`未対応の言語です: ${code}`);
  return language;
}
