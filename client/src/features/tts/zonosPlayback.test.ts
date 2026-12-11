import { afterEach, expect, it, vi } from "vitest";
import { playZonosPcm } from "./zonosPlayback";
import { getSpeechOutputs } from "./speechOutputs";

afterEach(() => vi.unstubAllGlobals());

it("keeps the other audio device selected without routing generated speech to it when monitoring is off", () => {
  const settings: Record<string, string> = {
    ttsOutputDevice: "cable",
    ttsMonitorDevice: "headphones",
    ttsMonitorEnabled: "false",
    otherAudioCaptureEnabled: "true",
  };
  vi.stubGlobal("localStorage", { getItem: (key: string) => settings[key] ?? null });
  expect(getSpeechOutputs()).toEqual(["cable"]);
});

it("routes streamed samples to both selected devices and closes both contexts", async () => {
  const sinks: string[] = [];
  const close = vi.fn(async () => {});
  const start = vi.fn();
  const settings: Record<string, string> = {
    ttsOutputDevice: "cable", ttsMonitorDevice: "headphones",
  };
  vi.stubGlobal("localStorage", { getItem: (key: string) => settings[key] ?? null });
  vi.stubGlobal("AudioContext", class {
    state = "running";
    currentTime = 0;
    destination = {};
    close = close;
    async setSinkId(id: string) { sinks.push(id); }
    async resume() {}
    createBuffer() { return { duration: 0.1, copyToChannel() {} }; }
    createBufferSource() {
      return {
        onended: () => {},
        connect() {},
        disconnect() {},
        start() { start(); queueMicrotask(() => this.onended()); },
      };
    }
  });
  const samples = new Float32Array(4800);
  const onStart = vi.fn();
  const result = await playZonosPcm([samples], new AbortController().signal, onStart);
  expect(result).toEqual([samples]);
  expect(sinks).toEqual(["cable", "headphones"]);
  expect(start).toHaveBeenCalledTimes(2);
  expect(onStart).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalledTimes(2);
});
