import { expect, test, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { speechLanguages } from "@/common/data/speechLanguages";
import { pickRecordingScript, recordingScripts, verifyTranscript } from "./challenges";
import { startVoiceCapture } from "./voiceCapture";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

test("every available language has its own set of complete scripts", () => {
  for (const { code } of speechLanguages) {
    expect(recordingScripts[code].length).toBeGreaterThanOrEqual(2);
    const script = pickRecordingScript(code);
    expect(recordingScripts[code]).toContain(script);
    expect(script.length).toBeGreaterThan(80);
    if (code !== "ja-JP") expect(recordingScripts["ja-JP"]).not.toContain(script);
  }
});

test("accepts case and punctuation differences in a matching transcript", () => {
  expect(verifyTranscript("Bonjour, c'est moi !", "bonjour cest moi", "whisper-small")).toBe(true);
  expect(verifyTranscript("Bonjour, c'est moi !", "guten Abend", "whisper-small")).toBe(false);
});

test("passes the selected script language to the recorder", async () => {
  await startVoiceCapture("capture", "microphone", "whisper-small", "ko-KR");
  expect(invoke).toHaveBeenCalledWith("start_voice_capture", {
    captureId: "capture",
    deviceId: "microphone",
    modelId: "whisper-small",
    language: "ko-KR",
  });
});
