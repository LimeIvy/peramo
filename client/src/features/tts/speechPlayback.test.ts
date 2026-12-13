import { afterEach, expect, it, vi } from "vitest";
import { playSpeechBlob, SpeechPlaybackQueue } from "./speechPlayback";

afterEach(() => vi.unstubAllGlobals());

it("waits for the current audio, skips a cancelled entry, and continues after an error", async () => {
  const queue = new SpeechPlaybackQueue();
  const first = new AbortController();
  const cancelled = new AbortController();
  const events: string[] = [];
  let completeFirst!: () => void;
  const firstEnded = new Promise<void>((resolve) => { completeFirst = resolve; });

  const playback = queue.enqueue(first.signal, async () => {
    events.push("first");
    await firstEnded;
  });
  const cancelledPlayback = queue.enqueue(cancelled.signal, async () => { events.push("cancelled"); });
  const observedCancellation = expect(cancelledPlayback).rejects.toMatchObject({ name: "AbortError" });
  const failed = queue.enqueue(first.signal, async () => { throw new Error("generation failed"); });
  const observedFailure = expect(failed).rejects.toThrow("generation failed");
  const next = queue.enqueue(first.signal, async () => { events.push("next"); });

  await Promise.resolve();
  expect(events).toEqual(["first"]);
  cancelled.abort();
  completeFirst();
  await Promise.all([playback, observedCancellation, observedFailure, next]);
  expect(events).toEqual(["first", "next"]);
});

class TestAudio {
  static players: TestAudio[] = [];
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  async setSinkId() {}
  play = vi.fn(async () => {});
  pause = vi.fn();
  removeAttribute() {}
  load() {}

  constructor() {
    TestAudio.players.push(this);
  }
}

function setupAudio(monitor: boolean) {
  TestAudio.players = [];
  vi.stubGlobal("Audio", TestAudio);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => key === "ttsMonitorDevice" && monitor ? "headphones" : null,
  });
}

it("holds the queue until both output devices finish playing", async () => {
  setupAudio(true);
  const queue = new SpeechPlaybackQueue();
  const controller = new AbortController();
  const onStart = vi.fn();
  const first = queue.enqueue(controller.signal, () => playSpeechBlob(new Blob(["voice"]), controller.signal, onStart));
  const next = vi.fn(async () => {});
  const second = queue.enqueue(controller.signal, next);

  await vi.waitFor(() => expect(onStart).toHaveBeenCalledTimes(1));
  const [primary, monitor] = TestAudio.players;
  primary.onended?.();
  await Promise.resolve();
  expect(next).not.toHaveBeenCalled();
  monitor.onended?.();
  await Promise.all([first, second]);
  expect(next).toHaveBeenCalledTimes(1);
});

it("stops active audio before advancing to the next queued item", async () => {
  setupAudio(false);
  const queue = new SpeechPlaybackQueue();
  const controller = new AbortController();
  const onStart = vi.fn();
  const first = queue.enqueue(controller.signal, () => playSpeechBlob(new Blob(["voice"]), controller.signal, onStart));
  const stopped = expect(first).rejects.toMatchObject({ name: "AbortError" });
  const next = queue.enqueue(new AbortController().signal, async () => {
    expect(TestAudio.players[0].pause).toHaveBeenCalledTimes(1);
  });

  await vi.waitFor(() => expect(onStart).toHaveBeenCalledTimes(1));
  controller.abort();
  await Promise.all([stopped, next]);
});
