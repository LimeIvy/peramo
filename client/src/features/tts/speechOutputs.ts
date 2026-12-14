import { ttsText } from "./ttsLabels";
import { invoke, isTauri } from "@tauri-apps/api/core";

export function getMonitorOutput(): string {
  return localStorage.getItem("ttsMonitorDevice") || "default";
}

export function isSpeechMonitorEnabled(): boolean {
  const enabled = localStorage.getItem("ttsMonitorEnabled");
  return enabled === null ? Boolean(localStorage.getItem("ttsMonitorDevice")) : enabled === "true";
}

export function getSpeechOutputs(): string[] {
  const primary = localStorage.getItem("ttsOutputDevice") || "default";
  const monitor = getMonitorOutput();
  return isSpeechMonitorEnabled() && monitor !== primary ? [primary, monitor] : [primary];
}

export async function suppressOtherCapture(signal: AbortSignal) {
  signal.throwIfAborted();
  if (!isTauri()) return () => {};
  const id = crypto.randomUUID();
  await invoke("set_output_capture_playback", { id, playing: true });
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    signal.removeEventListener("abort", release);
    void invoke("set_output_capture_playback", { id, playing: false }).catch(console.error);
  };
  if (signal.aborted) {
    release();
    signal.throwIfAborted();
  }
  signal.addEventListener("abort", release, { once: true });
  return release;
}

export async function selectSpeechOutput(
  target: { setSinkId?: (id: string) => Promise<void> },
  device: string,
) {
  if (device === "default") return;
  if (!target.setSinkId) throw new Error(ttsText().noSink);
  try {
    await target.setSinkId(device);
  } catch {
    throw new Error(ttsText().badSink);
  }
}
