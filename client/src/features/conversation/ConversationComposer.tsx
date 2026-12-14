import { Button, TextArea } from "@heroui/react";
import { SendHorizontal } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { defineMessages, useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import Mic from "@/features/stt/Mic";
import { useTranslationStore } from "@/features/translation/translationStore";

const labels = defineMessages({
  input: ["翻訳する文章", "Text to translate", "待翻译文本", "번역할 글", "Zu übersetzender Text", "Texto para traducir", "Texte à traduire", "Testo da tradurre", "Текст для перевода"],
  placeholder: [
    "翻訳する文章を入力",
    "Enter text to translate",
    "输入要翻译的文本",
    "번역할 내용을 입력하세요",
    "Text zum Übersetzen eingeben",
    "Escribe el texto que quieres traducir",
    "Saisissez le texte à traduire",
    "Inserisci il testo da tradurre",
    "Введите текст для перевода",
  ],
  translate: ["翻訳", "Translate", "翻译", "번역", "Übersetzen", "Traducir", "Traduire", "Traduci", "Перевести"],
});

type ConversationComposerProps = {
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
};

export default function ConversationComposer({ sourceLanguage, targetLanguage }: ConversationComposerProps) {
  const t = labels[useUiLocaleStore((state) => state.locale)];
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const addSegment = useTranslationStore((state) => state.addSegment);
  const text = draft.trim();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text) return;
    addSegment(text, "self", { sourceLanguage, targetLanguage });
    setDraft("");
    inputRef.current?.focus();
  }

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-2xl items-end gap-2 sm:gap-3">
      <label className="flex min-h-14 min-w-0 flex-1 cursor-text items-center rounded-button border border-button-border bg-button-muted px-3 py-4 focus-within:ring-2 focus-within:ring-primary-shadow">
        <TextArea
          ref={inputRef}
          aria-label={t.input}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          placeholder={t.placeholder}
          variant="secondary"
          rows={1}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          className="field-sizing-content min-h-[1lh] max-h-[3lh] min-w-0 flex-1 resize-none overflow-y-auto scrollbar-none rounded-none border-0 bg-transparent p-0 text-sm leading-5.5 shadow-none ring-0"
        />
      </label>
      <Button
        type="submit"
        aria-label={t.translate}
        isIconOnly
        variant="secondary"
        isDisabled={!text}
        className="size-14 shrink-0 rounded-button border border-button-border bg-secondary text-button-text"
      >
        <SendHorizontal aria-hidden="true" className="size-5" />
      </Button>
      <Mic language={sourceLanguage} />
    </form>
  );
}
