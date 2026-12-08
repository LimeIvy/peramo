import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import AppButton from "@/common/components/ui/button";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import {
  generateZonosSpeech,
  registerZonosEmbedding,
  type ZonosSpeaker,
} from "@/common/tts/zonosApi";

type ZonosStatus =
  | { status: "stopped" | "starting" }
  | { status: "ready"; baseUrl: string; generation: number }
  | { status: "failed"; message: string };

export default function ZonosSpeechCheck() {
  const speakerRef = useRef<{
    generation: number;
    speaker: ZonosSpeaker;
  } | null>(null);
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
      const embeddingBase64 = import.meta.env.VITE_DEV_ZONOS_EMBEDDING as
        | string
        | undefined;
      if (!import.meta.env.DEV || !embeddingBase64) {
        throw new Error(
          "開発用の検証データを設定してTauriを起動してください。",
        );
      }

      const result = await invoke<ZonosStatus>("get_zonos_server_status");
      if (result.status === "failed") throw new Error(result.message);
      if (result.status !== "ready") {
        throw new Error(
          "先にZONOS3の起動ボタンを押し、readyを確認してください。",
        );
      }

      let registration = speakerRef.current;
      if (registration?.generation !== result.generation) {
        const speaker = await registerZonosEmbedding(
          result.baseUrl,
          embeddingBase64,
          controller.signal,
        );
        registration = { generation: result.generation, speaker };
        speakerRef.current = registration;
      }

      const audio = await generateZonosSpeech(
        registration.speaker,
        text,
        language,
        controller.signal,
      );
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
      <div aria-live="polite">
        {isPending && <p>生成中…</p>}
        {error && <p>{error}</p>}
      </div>
      {audioUrl && <audio key={audioUrl} controls src={audioUrl} />}
    </section>
  );
}
