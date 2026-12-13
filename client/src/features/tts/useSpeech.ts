import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { getSpeechCacheKey, requestSpeech, type SpeechRequest } from "./ttsApi";
import { useTtsStore } from "./ttsStore";
import { isShortZonosUtterance, streamZonosSpeech } from "./zonosApi";
import { playZonosPcm } from "./zonosPlayback";
import { getZonosSpeaker } from "./zonosServer";
import { SpeechAudioCache } from "./speechAudioCache";
import { playSpeechBlob, type SpeechPlaybackQueue } from "./speechPlayback";

export type { SpeechAudio } from "./speechAudioCache";

const speechCache = new SpeechAudioCache();

type SpeechStatus = "idle" | "queued" | "loading" | "playing";

export function useSpeech(
  language?: SpeechLanguageCode,
  cache: Pick<SpeechAudioCache, "get" | "set"> = speechCache,
  queue?: SpeechPlaybackQueue,
) {
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  const stop = useCallback(() => {
    cancel();
    setStatus("idle");
  }, [cancel]);

  const play = useCallback(async (text: string, { profileId }: { profileId?: string } = {}) => {
    if (!text.trim()) return;

    cancel();
    setError(null);
    if (queue) setStatus("queued");
    const controller = new AbortController();
    controllerRef.current = controller;
    const { signal } = controller;

    const onStart = () => {
      if (controllerRef.current === controller) setStatus("playing");
    };
    const playback = async () => {
      setStatus("loading");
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
      if (request.provider === "zonos3" && !isShortZonosUtterance(request.text) && !(cached instanceof Blob)) {
        let started = false;
        try {
          const chunks = cached ?? streamZonosSpeech(request.speaker, request.text, request.language, signal);
          const samples = await playZonosPcm(chunks, signal, () => {
            started = true;
            onStart();
          });
          signal.throwIfAborted();
          if (!cached) cache.set(cacheKey, samples);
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

      await playSpeechBlob(blob, signal, onStart);
    };

    try {
      await (queue ? queue.enqueue(signal, playback) : playback());
    } catch (cause) {
      if (controllerRef.current !== controller) return;
      setError(
        cause instanceof TypeError
          ? "音声生成サービスに接続できません。サーバーの起動と接続先を確認してください。"
          : cause instanceof Error ? cause.message : "音声の取得または再生に失敗しました。",
      );
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setStatus("idle");
      }
    }
  }, [cache, cancel, language, queue]);

  useEffect(() => useTtsStore.subscribe((state, previous) => {
    if (state.provider !== previous.provider) {
      stop();
      setError(null);
    }
  }), [stop]);

  useEffect(() => cancel, [cancel]);

  return { play, stop, status, error };
}
