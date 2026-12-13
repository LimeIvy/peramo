import { Button, TextArea } from "@heroui/react";
import { SendHorizontal } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import Mic from "@/features/stt/Mic";
import { useTranslationStore } from "@/features/translation/translationStore";

type ConversationComposerProps = {
  sourceLanguage: SpeechLanguageCode;
  targetLanguage: SpeechLanguageCode;
};

export default function ConversationComposer({ sourceLanguage, targetLanguage }: ConversationComposerProps) {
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
          aria-label="翻訳する文章"
          aria-keyshortcuts="Control+Enter Meta+Enter"
          placeholder="翻訳する文章を入力"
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
        aria-label="翻訳"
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
