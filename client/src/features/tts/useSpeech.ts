import { ttsText } from "./ttsLabels";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { getSpeechCacheKey, requestSpeech, type SpeechRequest } from "./ttsApi";
import { useTtsStore } from "./ttsStore";
import { getZonosSpeaker, MissingVoiceProfileError } from "./zonosServer";
import { isTauri } from "@tauri-apps/api/core";
import { playSystemVoice } from "./systemVoice";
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
        if (!language) throw new Error(ttsText().noTarget);
        if (!isTauri() && profileId === undefined) {
          await playSystemVoice(text, language, signal, onStart, cache);
          return;
        }
        try {
          const speaker = await getZonosSpeaker(signal, { profileId });
          request = { provider, text, language, speaker };
        } catch (cause) {
          if (!(cause instanceof MissingVoiceProfileError) || profileId !== undefined) throw cause;
          await playSystemVoice(text, language, signal, onStart, cache);
          return;
        }
      } else {
        request = { provider, text, language };
      }

      const cacheKey = getSpeechCacheKey(request);
      let blob = cache.get(cacheKey);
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
          ? ttsText().offline
          : cause instanceof Error ? cause.message : ttsText().speechError,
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
