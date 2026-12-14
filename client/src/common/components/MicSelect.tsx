import { useUiMessages } from "@/common/data/uiMessages";
import { Mic } from "lucide-react";
import AudioDeviceSelect from "./AudioDeviceSelect";

export type AudioInputDevice = {
  id: string;
  name: string;
  isDefault: boolean;
};

type MicSelectProps = {
  devices: AudioInputDevice[];
  value: string;
  onChange: (deviceId: string) => void;
  isDisabled?: boolean;
  fullWidth?: boolean;
  label?: string;
};

export default function MicSelect({ label, ...props }: MicSelectProps) {
  const labels = useUiMessages();
  return <AudioDeviceSelect {...props} label={label ?? labels.mic} placeholder={labels.selectMic} icon={Mic} />;
}
