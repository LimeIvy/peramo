import { invoke, isTauri } from "@tauri-apps/api/core";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { playSpeechBlob } from "./speechPlayback";
import type { SpeechAudioCache } from "./speechAudioCache";
import { ttsText } from "./ttsLabels";

async function getBrowserVoices(synthesis: SpeechSynthesis, signal: AbortSignal) {
  const voices = synthesis.getVoices();
  if (voices.length) return voices;
  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      synthesis.removeEventListener("voiceschanged", done);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, 750);
    synthesis.addEventListener("voiceschanged", done, { once: true });
    signal.addEventListener("abort", done, { once: true });
  });
  signal.throwIfAborted();
  return synthesis.getVoices();
}

export async function playSystemVoice(
  text: string,
  language: SpeechLanguageCode | undefined,
  signal: AbortSignal,
  onStart: () => void,
  cache: Pick<SpeechAudioCache, "get" | "set">,
) {
  signal.throwIfAborted();
  if (isTauri()) {
    const key = JSON.stringify(["system", language, text.trim()]);
    let audio = cache.get(key);
    if (!audio) {
      try {
        const buffer = await invoke<ArrayBuffer>("synthesize_system_voice", { text, language });
        signal.throwIfAborted();
        audio = new Blob([buffer], { type: "audio/wav" });
        cache.set(key, audio);
      } catch {
        signal.throwIfAborted();
        throw new Error(ttsText().speechError);
      }
    }
    await playSpeechBlob(audio, signal, onStart);
    return;
  }

  const synthesis = window.speechSynthesis;
  if (!synthesis) throw new Error(ttsText().speechError);
  const localVoices = (await getBrowserVoices(synthesis, signal)).filter((voice) => voice.localService);
  const voice = localVoices.find((voice) => voice.lang === language)
    ?? localVoices.find((voice) => voice.lang.split("-")[0] === language?.split("-")[0])
    ?? localVoices.find((voice) => voice.default)
    ?? localVoices[0];
  if (!voice) throw new Error(ttsText().speechError);

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  let abort: (() => void) | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      abort = () => {
        reject(signal.reason);
        synthesis.cancel();
      };
      signal.addEventListener("abort", abort, { once: true });
      utterance.onstart = onStart;
      utterance.onend = () => resolve();
      utterance.onerror = () => reject(new Error(ttsText().speechError));
      synthesis.speak(utterance);
    });
  } finally {
    if (abort) signal.removeEventListener("abort", abort);
  }
}
