import { invoke } from "@tauri-apps/api/core";
import type { AudioInputDevice } from "@/common/components/MicSelect";
import { useMicStore } from "@/features/stt/micStore";
import type { WhisperModel } from "@/features/stt/WhisperModelList";
import { useWhisperModelSelection } from "@/features/stt/whisperModelStore";
import { getZonosStatus } from "@/features/tts/zonosServer";

export function selectRegistrationMicrophone(devices: AudioInputDevice[], deviceId: string) {
  return devices.find((device) => device.id === deviceId) ??
    devices.find((device) => device.isDefault) ??
    devices[0];
}

export async function prepareVoiceRegistration() {
  const { micDeviceId, recordingStatus } = useMicStore.getState();
  const { selectedModelId } = useWhisperModelSelection.getState();

  if (recordingStatus !== "idle") {
    throw new Error("会話タブの録音・文字起こしが終わってから開始してください。");
  }

  const zonos = await getZonosStatus();
  if (zonos.status === "failed") {
    throw new Error(zonos.message);
  }
  if (zonos.status !== "ready") {
    throw new Error(
      zonos.status === "starting"
        ? "ZONOS3は起動中です。準備ができてから再試行してください。"
        : "設定の「読み上げ」でローカルを選択し、ZONOS3の準備完了を待ってください。",
    );
  }

  if (!selectedModelId) {
    throw new Error("設定画面でWhisperモデルをダウンロードし、選択してください。");
  }

  const [devices, models] = await Promise.all([
    invoke<AudioInputDevice[]>("list_input_devices"),
    invoke<WhisperModel[]>("list_whisper_models"),
  ]);

  const microphone = selectRegistrationMicrophone(devices, micDeviceId);

  if (!microphone) {
    throw new Error("マイクが見つかりません。接続を確認してください。");
  }

  const whisperModel = models.find((model) => model.id === selectedModelId);
  if (!whisperModel?.downloaded) {
    throw new Error("選択したWhisperモデルを利用できません。設定画面で確認してください。");
  }

  return { zonos, microphone, whisperModel };
}
