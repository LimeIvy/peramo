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

export default function MicSelect({ label = "マイク", ...props }: MicSelectProps) {
  return <AudioDeviceSelect {...props} label={label} placeholder={label === "Microphone" ? "Select microphone" : "マイクを選択"} icon={Mic} />;
}
