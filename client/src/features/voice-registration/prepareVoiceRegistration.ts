import { voiceText } from "./voiceLabels";
import { invoke } from "@tauri-apps/api/core";
import type { AudioInputDevice } from "@/common/components/MicSelect";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";
import { useMicStore } from "@/features/stt/micStore";
import type { WhisperModel } from "@/features/stt/WhisperModelList";
import { useWhisperModelSelection } from "@/features/stt/whisperModelStore";
import { getReadyZonos } from "@/features/tts/zonosServer";

export function selectRegistrationMicrophone(devices: AudioInputDevice[], deviceId: string) {
  return devices.find((device) => device.id === deviceId) ??
    devices.find((device) => device.isDefault) ??
    devices[0];
}

export async function prepareVoiceRegistration(language: SpeechLanguageCode) {
  const { micDeviceId, recordingStatus } = useMicStore.getState();
  const { selectedModelId } = useWhisperModelSelection.getState();

  if (recordingStatus !== "idle") {
    throw new Error(voiceText().wait);
  }

  const zonos = await getReadyZonos();

  if (!selectedModelId) {
    throw new Error(voiceText().needWhisper);
  }

  const [devices, models] = await Promise.all([
    invoke<AudioInputDevice[]>("list_input_devices"),
    invoke<WhisperModel[]>("list_whisper_models"),
  ]);

  const microphone = selectRegistrationMicrophone(devices, micDeviceId);

  if (!microphone) {
    throw new Error(voiceText().noMic);
  }

  const whisperModel = models.find((model) => model.id === selectedModelId);
  if (!whisperModel?.downloaded) {
    throw new Error(voiceText().noWhisper);
  }

  return { zonos, microphone, whisperModel, language };
}
