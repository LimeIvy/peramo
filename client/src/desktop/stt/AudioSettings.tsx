import MicSelect from "@/common/components/MicSelect";
import Mic from "./Mic";
import { useMicrophoneSelection } from "./useMicrophoneSelection";
import type { SpeechLanguageCode } from "@/common/data/speechLanguages";

type AudioSettingsProps = {
  language: SpeechLanguageCode;
};

export default function AudioSettings({ language }: AudioSettingsProps) {
  const { devices, selectedDeviceId, setSelectedDeviceId } = useMicrophoneSelection();

  return (
    <div className="flex items-center justify-center gap-4">
      <MicSelect
        devices={devices}
        value={selectedDeviceId}
        onChange={setSelectedDeviceId}
      />

      <Mic deviceId={selectedDeviceId} language={language} />
    </div>
  );
}
