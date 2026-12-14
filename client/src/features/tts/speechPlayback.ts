import { ttsText } from "./ttsLabels";
import { getSpeechOutputs, selectSpeechOutput, suppressOtherCapture } from "./speechOutputs";

export class SpeechPlaybackQueue {
  private tail = Promise.resolve();

  enqueue(signal: AbortSignal, play: () => Promise<void>): Promise<void> {
    const playback = this.tail.then(() => {
      signal.throwIfAborted();
      return play();
    });
    this.tail = playback.catch(() => {});
    return playback;
  }
}

export async function playSpeechBlob(blob: Blob, signal: AbortSignal, onStart: () => void) {
  signal.throwIfAborted();
  const url = URL.createObjectURL(blob);
  let players: HTMLAudioElement[] = [];
  let releaseCapture: (() => void) | undefined;
  let abortPlayback: (() => void) | undefined;
  let closed = false;

  try {
    const outputs = getSpeechOutputs();
    players = outputs.map(() => new Audio(url));
    let remaining = players.length;
    const ended = new Promise<void>((resolve, reject) => {
      abortPlayback = () => reject(signal.reason);
      signal.addEventListener("abort", abortPlayback, { once: true });
      for (const player of players) {
        player.onended = () => {
          player.onended = null;
          if (--remaining === 0) resolve();
        };
        player.onerror = () => reject(new Error(ttsText().playError));
      }
    });
    const started = async () => {
      await Promise.all(players.map((player, index) => selectSpeechOutput(player, outputs[index])));
      signal.throwIfAborted();
      if (closed) return;
      releaseCapture = await suppressOtherCapture(signal);
      if (closed) {
        releaseCapture();
        return;
      }
      signal.throwIfAborted();
      await Promise.all(players.map((player) => player.play()));
      if (!closed && !signal.aborted) onStart();
    };
    await Promise.all([started(), ended]);
  } finally {
    closed = true;
    if (abortPlayback) signal.removeEventListener("abort", abortPlayback);
    for (const player of players) {
      player.onended = null;
      player.onerror = null;
      player.pause();
      player.removeAttribute("src");
      player.load();
    }
    URL.revokeObjectURL(url);
    releaseCapture?.();
  }
}
