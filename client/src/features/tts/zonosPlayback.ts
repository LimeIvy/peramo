import { getSpeechOutputs, selectSpeechOutput, suppressOtherCapture } from "./speechOutputs";
import { ZONOS_SAMPLE_RATE } from "./zonosApi";

type PcmSamples = Float32Array<ArrayBuffer>;
const INITIAL_BUFFER_SAMPLES = Math.round(ZONOS_SAMPLE_RATE * 0.08);
const FOLLOWING_BUFFER_SAMPLES = Math.round(ZONOS_SAMPLE_RATE * 0.01);
const SCHEDULING_LEAD_SECONDS = 0.015;

export async function playZonosPcm(
  chunks: AsyncIterable<PcmSamples> | Iterable<PcmSamples>,
  signal: AbortSignal,
  onStart: (scheduledTimeMs: number) => void,
): Promise<PcmSamples[]> {
  signal.throwIfAborted();
  const contexts: AudioContext[] = [];
  let cancelPlayback!: () => void;
  const cancelled = new Promise<void>((resolve) => { cancelPlayback = resolve; });
  signal.addEventListener("abort", cancelPlayback, { once: true });
  const received: PcmSamples[] = [];
  let pending: PcmSamples[] = [];
  let pendingSamples = 0;
  const nextTimes: number[] = [];
  let lastEnded: Promise<void> | undefined;
  let resumeTimer: ReturnType<typeof setTimeout> | undefined;
  let releaseCapture: (() => void) | undefined;

  function schedule() {
    const buffer = contexts[0].createBuffer(1, pendingSamples, ZONOS_SAMPLE_RATE);
    let offset = 0;
    for (const samples of pending) {
      buffer.copyToChannel(samples, 0, offset);
      offset += samples.length;
    }
    pending = [];
    pendingSamples = 0;

    const isFirst = !lastEnded;
    lastEnded = Promise.all(contexts.map((context, index) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      const now = context.currentTime;
      const startTime = isFirst || nextTimes[index] < now ? now + SCHEDULING_LEAD_SECONDS : nextTimes[index];
      const ended = new Promise<void>((resolve) => {
        source.onended = () => {
          source.disconnect();
          resolve();
        };
      });
      source.start(startTime);
      nextTimes[index] = startTime + buffer.duration;
      if (isFirst && index === 0) onStart(performance.now() + (startTime - now) * 1_000);
      return ended;
    })).then(() => {});
  }

  try {
    for (const device of getSpeechOutputs()) {
      const context = new AudioContext({ sampleRate: ZONOS_SAMPLE_RATE, latencyHint: "interactive" });
      contexts.push(context);
      await selectSpeechOutput(context as AudioContext & { setSinkId?: (id: string) => Promise<void> }, device);
      signal.throwIfAborted();
    }
    const resumeDeadline = new Promise<void>((resolve) => {
      resumeTimer = setTimeout(resolve, 500);
    });
    await Promise.race([Promise.all(contexts.map((context) => context.resume())), cancelled, resumeDeadline]);
    clearTimeout(resumeTimer);
    signal.throwIfAborted();
    if (contexts.some((context) => context.state !== "running")) throw new Error("音声再生を開始できませんでした。");

    for await (const samples of chunks) {
      signal.throwIfAborted();
      received.push(samples);
      pending.push(samples);
      pendingSamples += samples.length;
      if (pendingSamples >= (lastEnded ? FOLLOWING_BUFFER_SAMPLES : INITIAL_BUFFER_SAMPLES)) {
        releaseCapture ??= await suppressOtherCapture(signal);
        signal.throwIfAborted();
        schedule();
      }
    }
    signal.throwIfAborted();
    if (pendingSamples) {
      releaseCapture ??= await suppressOtherCapture(signal);
      signal.throwIfAborted();
      schedule();
    }
    if (!lastEnded) throw new Error("ZONOS3から音声が返りませんでした。");

    await Promise.race([lastEnded, cancelled]);
    signal.throwIfAborted();
    return received;
  } finally {
    clearTimeout(resumeTimer);
    signal.removeEventListener("abort", cancelPlayback);
    await Promise.all(contexts.map((context) => context.close().catch(() => {})));
    releaseCapture?.();
  }
}
