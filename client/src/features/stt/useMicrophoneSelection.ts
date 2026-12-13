import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AudioInputDevice } from "@/common/components/MicSelect";
import { useMicStore } from "./micStore";

export function useMicrophoneSelection() {
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const selectedDeviceId = useMicStore((state) => state.micDeviceId);
  const setSelectedDeviceId = useMicStore((state) => state.setMicDeviceId);

  useEffect(() => {
    let active = true;
    void invoke<AudioInputDevice[]>("list_input_devices").then((result) => {
      if (!active) return;
      setDevices(result);
      setError(result.length ? null : "使用できるマイクが見つかりません。");

      const storedDeviceId = useMicStore.getState().micDeviceId;
      if (result.some((device) => device.id === storedDeviceId)) return;

      const defaultDevice = result.find((device) => device.isDefault);
      setSelectedDeviceId(defaultDevice?.id ?? result[0]?.id ?? "");
    }).catch((cause: unknown) => {
      if (active) setError(String(cause));
    });
    return () => { active = false; };
  }, [setSelectedDeviceId]);

  return { devices, selectedDeviceId, setSelectedDeviceId, error };
}
