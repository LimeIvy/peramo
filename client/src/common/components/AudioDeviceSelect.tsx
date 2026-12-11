import { ListBox, Select } from "@heroui/react";
import type { LucideIcon } from "lucide-react";

type AudioDeviceOption = {
  id: string;
  name: string;
};

type AudioDeviceSelectProps = {
  devices: AudioDeviceOption[];
  value: string;
  onChange: (deviceId: string) => void;
  isDisabled?: boolean;
  label: string;
  placeholder?: string;
  icon: LucideIcon;
};

function DeviceName({ value }: { value: string }) {
  const match = value.match(/^(.*?)\s*(\([^()]+\))$/);
  const name = match?.[1] ?? value;
  const detail = match?.[2];

  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate">{name}</span>
      {detail && (
        <span className="truncate text-xs opacity-60">
          {detail}
        </span>
      )}
    </span>
  );
}

export default function AudioDeviceSelect({ devices, value, onChange, isDisabled, label, placeholder, icon: Icon }: AudioDeviceSelectProps) {
  return (
    <Select<AudioDeviceOption, "single">
      aria-label={label}
      isDisabled={isDisabled}
      placeholder={placeholder}
      selectedKey={value || null}
      onSelectionChange={(key) => {
        if (key !== null) {
          onChange(String(key));
        }
      }}
    >
      <Select.Trigger className="w-72 max-w-full">
        <Select.Value />

        <Select.Indicator />
      </Select.Trigger>

      <Select.Popover>
        <ListBox<AudioDeviceOption> items={devices}>
          {(device) => (
            <ListBox.Item id={device.id} textValue={device.name}>
              <span className="flex min-w-0 items-center gap-2">
                <Icon className="h-5 w-5 shrink-0" />

                <DeviceName value={device.name} />
              </span>

              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
