import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AudioInputDevice } from "@/common/components/MicSelect";
import { useMicStore } from "./micStore";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { sttMessages } from "./sttMessages";

export function useMicrophoneSelection() {
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = sttMessages[locale];
  const [failure, setFailure] = useState<{ detail?: string } | null>(null);
  const selectedDeviceId = useMicStore((state) => state.micDeviceId);
  const setSelectedDeviceId = useMicStore((state) => state.setMicDeviceId);

  useEffect(() => {
    let active = true;
    void invoke<AudioInputDevice[]>("list_input_devices").then((result) => {
      if (!active) return;
      setDevices(result);
      setFailure(result.length ? null : {});

      const storedDeviceId = useMicStore.getState().micDeviceId;
      if (result.some((device) => device.id === storedDeviceId)) return;

      const defaultDevice = result.find((device) => device.isDefault);
      setSelectedDeviceId(defaultDevice?.id ?? result[0]?.id ?? "");
    }).catch((cause: unknown) => {
      if (active) setFailure({ detail: String(cause) });
    });
    return () => { active = false; };
  }, [setSelectedDeviceId]);

  const error = failure && (failure.detail ? `${labels.microphoneFailed} ${failure.detail}` : labels.microphoneMissing);
  return { devices, selectedDeviceId, setSelectedDeviceId, error };
}
