import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { ttsLabels } from "./ttsLabels";
import { useEffect, useRef, useState } from "react";
import AppButton from "@/common/components/ui/button";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { requestSpeech } from "./ttsApi";
import { getZonosSpeaker } from "./zonosServer";

export default function ZonosSpeechCheck() {
  const labels = ttsLabels[useUiLocaleStore((state) => state.locale)];
  const requestRef = useRef<AbortController | null>(null);
  const urlRef = useRef<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  async function generate(text: string, language: SpeechLanguageCode) {
    if (requestRef.current) return;

    const controller = new AbortController();
    requestRef.current = controller;
    setIsPending(true);
    setError(null);

    try {
      const speaker = await getZonosSpeaker(controller.signal, { allowDevFallback: true });
      const audio = await requestSpeech({ provider: "zonos3", speaker, text, language }, controller.signal);
      if (controller.signal.aborted) return;

      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(audio);
      setAudioUrl(urlRef.current);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setIsPending(false);
      }
    }
  }

  return (
    <section aria-label={labels.speechCheck} className="space-y-3 p-4">
      <div className="flex flex-wrap gap-2">
        <AppButton
          isDisabled={isPending}
          onPress={() =>
            void generate("こんにちは。音声生成のテストです。", "ja-JP")
          }
        >
          {labels.testJapanese}
        </AppButton>
        <AppButton
          isDisabled={isPending}
          onPress={() =>
            void generate("Hello. This is a speech generation test.", "en-US")
          }
        >
          {labels.testEnglish}
        </AppButton>
      </div>
      <div aria-live="polite">
        {isPending && <p>{labels.generating}</p>}
        {error && <p>{error}</p>}
      </div>
      {audioUrl && <audio key={audioUrl} controls src={audioUrl} />}
    </section>
  );
}
