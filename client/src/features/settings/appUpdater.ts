import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { create } from "zustand";
import { useLocalStartup } from "@/app/localStartup";
import { useMicStore } from "@/features/stt/micStore";
import { useWhisperModelStore } from "@/features/stt/whisperModelStore";
import { useZonosRuntime } from "@/features/tts/zonosRuntime";

type AvailableUpdate = { status: "available"; version: string; notes: string | null };
type CheckResult = { status: "disabled" } | { status: "current" } | AvailableUpdate;
export type InstallProgress = { status: "downloading"; percent: number | null } | { status: "installing" };
export type UpdateStatus = CheckResult | InstallProgress | { status: "idle" | "checking" | "error" };

export const useAppUpdater = create<{
  update: UpdateStatus;
  dismissedVersion: string | null;
}>(() => ({ update: { status: "idle" }, dismissedVersion: null }));

export function isUpdating(update: UpdateStatus): update is InstallProgress {
  return update.status === "downloading" || update.status === "installing";
}

export async function checkAppUpdate() {
  if (!isTauri()) {
    useAppUpdater.setState({ update: { status: "disabled" } });
    return;
  }
  const { update } = useAppUpdater.getState();
  if (isUpdating(update) || update.status === "checking") return;
  useAppUpdater.setState({ update: { status: "checking" } });
  try {
    useAppUpdater.setState({ update: await invoke<CheckResult>("check_app_update") });
  } catch (error) {
    console.error("Update check failed", error);
    useAppUpdater.setState({ update: { status: "error" } });
  }
}

export function isUpdateBlocked() {
  const { translation, whisper } = useLocalStartup.getState();
  const { status: zonos } = useZonosRuntime.getState();
  return translation.status === "starting" || whisper.status === "starting" ||
    zonos === "installing" || zonos === "starting" || zonos === "stopping" ||
    useWhisperModelStore.getState().progress !== null || useMicStore.getState().recordingStatus !== "idle";
}

export function subscribeToUpdateBlocker(listener: () => void) {
  const unsubscribe = [
    useLocalStartup.subscribe(listener),
    useZonosRuntime.subscribe(listener),
    useWhisperModelStore.subscribe(listener),
    useMicStore.subscribe(listener),
  ];
  return () => unsubscribe.forEach((stop) => stop());
}

export async function installAppUpdate() {
  const { update } = useAppUpdater.getState();
  if (update.status !== "available" || isUpdateBlocked()) return;

  useAppUpdater.setState({ update: { status: "downloading", percent: null } });
  const progress = new Channel<InstallProgress>((next) => useAppUpdater.setState({ update: next }));
  try {
    await invoke("install_app_update", { version: update.version, onProgress: progress });
  } catch (error) {
    console.error("Update installation failed", error);
    useAppUpdater.setState({ update: { status: "error" } });
  }
}
