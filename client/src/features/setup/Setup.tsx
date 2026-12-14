import { useEffect } from "react";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { completeInitialSetup, installInitialModel, setupModels, useInitialSetup } from "./initialSetup";
import SetupScreen from "./SetupScreen";

export default function Setup() {
  const locale = useUiLocaleStore((state) => state.locale);
  const models = useInitialSetup((state) => state.models);

  useEffect(() => {
    for (const model of setupModels) void installInitialModel(model);
  }, []);

  return (
    <SetupScreen
      locale={locale}
      onLocaleChange={useUiLocaleStore.getState().setLocale}
      models={models}
      onRetry={(model) => void installInitialModel(model)}
      onContinue={completeInitialSetup}
    />
  );
}
