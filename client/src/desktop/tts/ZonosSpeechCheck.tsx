import { useEffect, useRef, useState } from "react";
import AppButton from "@/common/components/ui/button";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { requestSpeech } from "@/common/tts/ttsApi";
import { useTtsStore } from "@/common/tts/ttsStore";
import { getZonosSpeaker } from "@/common/tts/zonosServer";

export default function ZonosSpeechCheck() {
  const provider = useTtsStore((state) => state.provider);
  const setProvider = useTtsStore((state) => state.setProvider);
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
    <section aria-label="ZONOS3の音声生成確認" className="space-y-3 p-4">
      <div className="flex flex-wrap gap-2">
        <AppButton
          isDisabled={isPending}
          onPress={() =>
            void generate("こんにちは。音声生成のテストです。", "ja-JP")
          }
        >
          日本語の音声を生成
        </AppButton>
        <AppButton
          isDisabled={isPending}
          onPress={() =>
            void generate("Hello. This is a speech generation test.", "en-US")
          }
        >
          英語の音声を生成
        </AppButton>
      </div>
      <p aria-live="polite">会話の読み上げ: {provider === "zonos3" ? "ZONOS3-Mini" : "CosyVoice 3"}</p>
      <AppButton
        variant="secondary"
        onPress={() => setProvider(provider === "zonos3" ? "cosyvoice" : "zonos3")}
      >
        {provider === "zonos3" ? "会話の読み上げをCosyVoice 3に切り替える" : "会話の読み上げをZONOS3に切り替える"}
      </AppButton>
      <div aria-live="polite">
        {isPending && <p>生成中…</p>}
        {error && <p>{error}</p>}
      </div>
      {audioUrl && <audio key={audioUrl} controls src={audioUrl} />}
    </section>
  );
}
