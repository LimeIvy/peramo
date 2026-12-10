import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { getSpeechCacheKey, requestSpeech, type SpeechRequest } from "./ttsApi";
import { useTtsStore } from "./ttsStore";
import { streamZonosSpeech } from "./zonosApi";
import { playZonosPcm } from "./zonosPlayback";
import { getZonosSpeaker } from "./zonosServer";

export type SpeechAudio = Blob | Float32Array<ArrayBuffer>[];
type SpeechAudioCache = {
  get: (key: string) => SpeechAudio | undefined;
  set: (key: string, audio: SpeechAudio) => void;
};

const speechCache = new Map<string, SpeechAudio>();

type SpeechStatus = "idle" | "loading" | "playing";

export function useSpeech(language?: SpeechLanguageCode, cache: SpeechAudioCache = speechCache) {
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const cleanup = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    requestIdRef.current += 1;
    cleanup();
    setStatus("idle");
  }, [cleanup]);

  const play = useCallback(async (text: string, { profileId }: { profileId?: string } = {}) => {
    if (!text.trim()) return;

    const requestId = ++requestIdRef.current;
    cleanup();
    setError(null);
    setStatus("loading");
    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const { signal } = controller;
      const provider = profileId === undefined ? useTtsStore.getState().provider : "zonos3";
      let request: SpeechRequest;
      if (provider === "zonos3") {
        if (!language) throw new Error("翻訳先の言語を取得できませんでした。");
        const speaker = await getZonosSpeaker(signal, { profileId });
        request = { provider, text, language, speaker };
      } else {
        request = { provider, text, language };
      }

      const cacheKey = getSpeechCacheKey(request);
      const cached = cache.get(cacheKey);
      if (request.provider === "zonos3" && !(cached instanceof Blob)) {
        let started = false;
        try {
          const chunks = cached ?? streamZonosSpeech(request.speaker, request.text, request.language, signal);
          const samples = await playZonosPcm(chunks, signal, () => {
            started = true;
            if (requestId === requestIdRef.current) setStatus("playing");
          });
          if (requestId !== requestIdRef.current) return;
          if (!cached) cache.set(cacheKey, samples);
          cleanup();
          setStatus("idle");
          return;
        } catch (cause) {
          if (started || signal.aborted) throw cause;
          // Older runtimes and blocked Web Audio can still use the existing WAV path.
        }
      }

      let blob = cached instanceof Blob ? cached : undefined;
      if (!blob) {
        blob = await requestSpeech(request, signal);
        signal.throwIfAborted();
        cache.set(cacheKey, blob);
      }

      if (requestId !== requestIdRef.current) return;
      controllerRef.current = null;
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;

      audio.onended = () => {
        if (requestId !== requestIdRef.current) return;
        cleanup();
        setStatus("idle");
      };
      audio.onerror = () => {
        if (requestId !== requestIdRef.current) return;
        requestIdRef.current += 1;
        cleanup();
        setError("音声を再生できませんでした。");
        setStatus("idle");
      };

      await audio.play();
      if (requestId === requestIdRef.current && audioRef.current === audio) {
        setStatus("playing");
      }
    } catch (cause) {
      if (requestId !== requestIdRef.current) return;
      cleanup();
      setStatus("idle");
      setError(
        cause instanceof TypeError
          ? "音声生成サービスに接続できません。サーバーの起動と接続先を確認してください。"
          : cause instanceof Error ? cause.message : "音声の取得または再生に失敗しました。",
      );
    }
  }, [cache, cleanup, language]);

  useEffect(() => useTtsStore.subscribe((state, previous) => {
    if (state.provider !== previous.provider) {
      stop();
      setError(null);
    }
  }), [stop]);

  useEffect(() => () => {
    requestIdRef.current += 1;
    cleanup();
  }, [cleanup]);

  return { play, stop, status, error };
}
