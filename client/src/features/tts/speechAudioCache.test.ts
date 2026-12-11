import { expect, it } from "vitest";
import { SpeechAudioCache } from "./speechAudioCache";

it("bounds cached WAV and PCM bytes and evicts the least recently used clip", () => {
  const cache = new SpeechAudioCache(12, 3);
  const pcm = [new Float32Array(2)];
  const wav = new Blob(["1234"]);
  cache.set("wav", wav);
  cache.set("pcm", pcm);
  expect(cache.get("wav")).toBe(wav);
  cache.set("new", wav);
  expect(cache.get("pcm")).toBeUndefined();
  expect(cache.get("wav")).toBe(wav);
  expect(cache.get("new")).toBe(wav);
});

it("counts replacements once and skips clips larger than the budget", () => {
  const cache = new SpeechAudioCache(4, 1);
  const wav = new Blob(["1234"]);
  cache.set("wav", wav);
  cache.set("wav", wav);
  cache.set("oversized", [new Float32Array(2)]);
  expect(cache.get("oversized")).toBeUndefined();
  expect(cache.get("wav")).toBe(wav);
});
