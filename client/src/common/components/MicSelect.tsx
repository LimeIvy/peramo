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
};

export default function MicSelect(props: MicSelectProps) {
  return <AudioDeviceSelect {...props} label="マイク" placeholder="マイクを選択" icon={Mic} />;
}
