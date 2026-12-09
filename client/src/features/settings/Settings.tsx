import { getVersion } from "@tauri-apps/api/app";
import { isTauri } from "@tauri-apps/api/core";
import { useEffect, useState, useSyncExternalStore } from "react";
import MicSelect from "@/common/components/MicSelect";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { useTtsStore } from "@/features/tts/ttsStore";
import { applyZonosProvider, useZonosRuntime } from "@/features/tts/zonosRuntime";
import ZonosPreparation from "@/features/tts/ZonosPreparation";
import SettingsScreen from "./SettingsScreen";
import { useMicrophoneSelection } from "../stt/useMicrophoneSelection";
import WhisperModelSettings from "../stt/WhisperModelSettings";
import AppInformationSettings from "./AppInformationSettings";
import AppUpdateSettings from "./AppUpdateSettings";
import { checkAppUpdate, installAppUpdate, isUpdateBlocked, subscribeToUpdateBlocker, useAppUpdater } from "./appUpdater";

function DeviceSettings() {
  const { devices, selectedDeviceId, setSelectedDeviceId, error } = useMicrophoneSelection();

  return (
    <div lang="ja" className="space-y-2">
      <MicSelect devices={devices} value={selectedDeviceId} onChange={setSelectedDeviceId} isDisabled={devices.length === 0} />
      {error && <p role="alert" className="text-sm wrap-anywhere text-red-700">マイク一覧を取得できませんでした。{error}</p>}
    </div>
  );
}

export default function Settings() {
  const locale = useUiLocaleStore((state) => state.locale);
  const setLocale = useUiLocaleStore((state) => state.setLocale);
  const provider = useTtsStore((state) => state.provider);
  const setProvider = useTtsStore((state) => state.setProvider);
  const zonos = useZonosRuntime();
  const update = useAppUpdater((state) => state.update);
  const [version, setVersion] = useState<string | null>(null);
  const updateBlocked = useSyncExternalStore(subscribeToUpdateBlocker, isUpdateBlocked);

  useEffect(() => {
    if (!isTauri()) return;

    let active = true;
    void getVersion().then((currentVersion) => {
      if (active) setVersion(currentVersion);
    }).catch((error) => console.error("Could not read the installed app version", error));
    return () => { active = false; };
  }, []);

  return (
    <SettingsScreen
      locale={locale}
      onLocaleChange={setLocale}
      provider={provider}
      onProviderChange={setProvider}
      generalExtras={(
        <>
          <AppUpdateSettings locale={locale} update={update} blocked={updateBlocked}
            onCheck={() => void checkAppUpdate()} onInstall={() => void installAppUpdate()} />
          <AppInformationSettings locale={locale} version={version} />
        </>
      )}
      devices={<DeviceSettings />}
      transcription={<div lang="ja"><WhisperModelSettings /></div>}
      speechExtras={(
        <ZonosPreparation state={zonos} locale={locale} onRetry={() => void applyZonosProvider(provider)} />
      )}
    />
  );
}
