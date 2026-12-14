import { useEffect } from "react";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { sttMessages } from "./sttMessages";
import WhisperModelList from "./WhisperModelList";
import { useWhisperModelSelection, useWhisperModelStore } from "./whisperModelStore";

export default function WhisperModelSettings() {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = sttMessages[locale];
  const selectedModelId = useWhisperModelSelection((state) => state.selectedModelId);
  const {
    models, progress, isLoading, error, loadModels, downloadModel, selectModel,
  } = useWhisperModelStore();

  useEffect(() => {
    if (!useWhisperModelStore.getState().progress) void loadModels();
  }, [loadModels]);

  const message = error?.modelName
    ? labels.downloadFailed.replace("{model}", error.modelName)
    : labels.loadFailed;

  return (
    <WhisperModelList
      models={models}
      selectedModelId={selectedModelId}
      progress={progress}
      isLoading={isLoading}
      error={error && `${message} ${error.detail}`}
      onDownload={(id) => void downloadModel(id)}
      onSelect={selectModel}
      onReload={() => void loadModels()}
    />
  );
}
