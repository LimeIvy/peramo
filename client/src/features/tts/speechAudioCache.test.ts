import { expect, it } from "vitest";
import { SpeechAudioCache } from "./speechAudioCache";

it("bounds cached WAV bytes and evicts the least recently used clip", () => {
  const cache = new SpeechAudioCache(12, 3);
  const larger = new Blob(["12345678"]);
  const wav = new Blob(["1234"]);
  cache.set("wav", wav);
  cache.set("larger", larger);
  expect(cache.get("wav")).toBe(wav);
  cache.set("new", wav);
  expect(cache.get("larger")).toBeUndefined();
  expect(cache.get("wav")).toBe(wav);
  expect(cache.get("new")).toBe(wav);
});

it("counts replacements once and skips clips larger than the budget", () => {
  const cache = new SpeechAudioCache(4, 1);
  const wav = new Blob(["1234"]);
  cache.set("wav", wav);
  cache.set("wav", wav);
  cache.set("oversized", new Blob(["12345678"]));
  expect(cache.get("oversized")).toBeUndefined();
  expect(cache.get("wav")).toBe(wav);
});
