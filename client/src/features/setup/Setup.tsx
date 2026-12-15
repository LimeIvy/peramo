import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { completeInitialSetup, installInitialModel, setupModels, useInitialSetup } from "./initialSetup";
import SetupScreen from "./SetupScreen";
import { useTtsStore } from "@/features/tts/ttsStore";

export default function Setup() {
  const locale = useUiLocaleStore((state) => state.locale);
  const models = useInitialSetup((state) => state.models);
  const [version, setVersion] = useState<string>();
  const provider = useTtsStore((state) => state.provider);
  const setProvider = useTtsStore((state) => state.setProvider);

  useEffect(() => {
    for (const model of setupModels) void installInitialModel(model);
    let active = true;
    void getVersion().then((value) => {
      if (active) setVersion(value);
    }).catch(() => console.warn("Could not read the installed app version"));
    return () => { active = false; };
  }, []);

  return (
    <SetupScreen
      locale={locale}
      version={version}
      provider={provider}
      onProviderChange={setProvider}
      onLocaleChange={useUiLocaleStore.getState().setLocale}
      models={models}
      onRetry={(model) => void installInitialModel(model)}
      onContinue={completeInitialSetup}
    />
  );
}
