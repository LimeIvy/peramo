import { useEffect } from "react";
import WhisperModelList from "./WhisperModelList";
import { useWhisperModelSelection, useWhisperModelStore } from "./whisperModelStore";

export default function WhisperModelSettings() {
  const selectedModelId = useWhisperModelSelection((state) => state.selectedModelId);
  const {
    models, progress, isLoading, error, loadModels, downloadModel, selectModel,
  } = useWhisperModelStore();

  useEffect(() => {
    if (!useWhisperModelStore.getState().progress) void loadModels();
  }, [loadModels]);

  return (
    <WhisperModelList
      models={models}
      selectedModelId={selectedModelId}
      progress={progress}
      isLoading={isLoading}
      error={error}
      onDownload={(id) => void downloadModel(id)}
      onSelect={selectModel}
      onReload={() => void loadModels()}
    />
  );
}
