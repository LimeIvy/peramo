import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

const alwaysOnTopKey = "peramo.alwaysOnTop";

export function readAlwaysOnTop() {
  return localStorage.getItem(alwaysOnTopKey) === "true";
}

export async function setAlwaysOnTop(enabled: boolean) {
  if (!isTauri()) return;
  await getCurrentWindow().setAlwaysOnTop(enabled);
  localStorage.setItem(alwaysOnTopKey, String(enabled));
}
