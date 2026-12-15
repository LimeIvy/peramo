import { getVersion } from "@tauri-apps/api/app";
import { isTauri } from "@tauri-apps/api/core";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import MicSelect from "@/common/components/MicSelect";
import { useUiLocaleStore, type UiLocale } from "@/common/stores/uiLocaleStore";
import { useTtsStore } from "@/features/tts/ttsStore";
import { applyZonosProvider, useZonosRuntime } from "@/features/tts/zonosRuntime";
import ZonosPreparation from "@/features/tts/ZonosPreparation";
import SettingsScreen from "./SettingsScreen";
import { useMicrophoneSelection } from "../stt/useMicrophoneSelection";
import WhisperModelSettings from "../stt/WhisperModelSettings";
import AppInformationSettings from "./AppInformationSettings";
import AppUpdateSettings from "./AppUpdateSettings";
import AlwaysOnTopSettings from "./AlwaysOnTopSettings";
import { listVoiceProfiles } from "@/features/voice-registration/voiceProfiles";
import { audioLabels } from "./audioLabels";
import AudioThresholdTest from "./AudioThresholdTest";
import { checkAppUpdate, installAppUpdate, isUpdateBlocked, subscribeToUpdateBlocker, useAppUpdater } from "./appUpdater";

function DeviceSettings({ locale }: { locale: UiLocale }) {
  const { devices, selectedDeviceId, setSelectedDeviceId, error } = useMicrophoneSelection();

  return (
    <div className="space-y-2">
      <MicSelect devices={devices} value={selectedDeviceId} onChange={setSelectedDeviceId} isDisabled={devices.length === 0}
        label={audioLabels[locale].microphone} fullWidth />
      <AudioThresholdTest key={selectedDeviceId} locale={locale} label={audioLabels[locale].microphone} source="mic" deviceId={selectedDeviceId} />
      {error && (
        <p role="alert" className="text-sm wrap-anywhere text-red-700">
          {audioLabels[locale].microphoneError} {error}
        </p>
      )}
    </div>
  );
}

export default function Settings() {
  const { pathname } = useLocation();
  const locale = useUiLocaleStore((state) => state.locale);
  const setLocale = useUiLocaleStore((state) => state.setLocale);
  const provider = useTtsStore((state) => state.provider);
  const setProvider = useTtsStore((state) => state.setProvider);
  const zonos = useZonosRuntime();
  const update = useAppUpdater((state) => state.update);
  const [version, setVersion] = useState<string | null>(null);
  const [hasVoiceProfiles, setHasVoiceProfiles] = useState<boolean>();
  const updateBlocked = useSyncExternalStore(subscribeToUpdateBlocker, isUpdateBlocked);

  useEffect(() => {
    if (!isTauri()) return;

    let active = true;
    void getVersion().then((currentVersion) => {
      if (active) setVersion(currentVersion);
    }).catch((error) => console.error("Could not read the installed app version", error));
    void listVoiceProfiles().then(({ profiles }) => {
      if (active) setHasVoiceProfiles(profiles.length > 0);
    }).catch(() => console.warn("Could not load voice profiles"));
    return () => { active = false; };
  }, []);

  return (
    <SettingsScreen
      key={pathname}
      locale={locale}
      defaultSelectedKey={pathname === "/settings/devices" ? "devices" : "general"}
      onLocaleChange={setLocale}
      provider={provider}
      onProviderChange={setProvider}
      generalExtras={(
        <>
          {isTauri() && <AlwaysOnTopSettings locale={locale} />}
          <AppUpdateSettings locale={locale} update={update} blocked={updateBlocked}
            onCheck={() => void checkAppUpdate()} onInstall={() => void installAppUpdate()} />
          <AppInformationSettings locale={locale} version={version} />
        </>
      )}
      microphone={<DeviceSettings locale={locale} />}
      transcription={<div lang="ja"><WhisperModelSettings /></div>}
      speechExtras={(
        <ZonosPreparation state={zonos} locale={locale} hasVoiceProfiles={hasVoiceProfiles} onRetry={() => void applyZonosProvider(provider)} />
      )}
    />
  );
}
