import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearStudyAudioCaches, studyRecordingCache, studySampleCache } from "./studyAudioCache";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  clearStudyAudioCaches();
  vi.useRealTimers();
});

it("expires each clip five minutes after saving it, regardless of replay", () => {
  const clip = new Blob(["audio"]);
  studySampleCache.set("sample", clip);
  vi.advanceTimersByTime(60_000);
  studyRecordingCache.set("phrase", clip);

  vi.advanceTimersByTime(239_999);
  expect(studySampleCache.get("sample")).toBe(clip);
  expect(studyRecordingCache.get("phrase")).toBe(clip);

  vi.advanceTimersByTime(1);
  expect(studySampleCache.get("sample")).toBeUndefined();
  expect(studyRecordingCache.get("phrase")).toBe(clip);
  vi.advanceTimersByTime(60_000);
  expect(studyRecordingCache.get("phrase")).toBeUndefined();
});

it("keeps the latest recording and clears both caches and their timers on exit", () => {
  studyRecordingCache.set("phrase", new Blob(["old"]));
  vi.advanceTimersByTime(60_000);
  const latest = new Blob(["latest"]);
  studyRecordingCache.set("phrase", latest);
  studySampleCache.set("sample", new Blob(["sample"]));
  vi.advanceTimersByTime(240_000);
  expect(studyRecordingCache.get("phrase")).toBe(latest);

  const onChange = vi.fn();
  const unsubscribe = studyRecordingCache.subscribe(onChange);
  clearStudyAudioCaches();
  expect(studySampleCache.get("sample")).toBeUndefined();
  expect(studyRecordingCache.get("phrase")).toBeUndefined();
  expect(vi.getTimerCount()).toBe(0);
  expect(onChange).toHaveBeenCalledOnce();
  unsubscribe();
});
