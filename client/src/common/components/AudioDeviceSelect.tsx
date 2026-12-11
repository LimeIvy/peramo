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
  onOpenChange?: (isOpen: boolean) => void;
  isDisabled?: boolean;
  label: string;
  placeholder?: string;
  icon: LucideIcon;
  fullWidth?: boolean;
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

export default function AudioDeviceSelect({ devices, value, onChange, onOpenChange, isDisabled, label, placeholder, icon: Icon, fullWidth }: AudioDeviceSelectProps) {
  return (
    <Select<AudioDeviceOption, "single">
      aria-label={label}
      isDisabled={isDisabled}
      placeholder={placeholder}
      onOpenChange={onOpenChange}
      selectedKey={value || null}
      onSelectionChange={(key) => {
        if (key !== null) {
          onChange(String(key));
        }
      }}
    >
      <Select.Trigger className={fullWidth
        ? "h-10 w-full max-w-full rounded-full border border-neutral-300 bg-button-surface px-4 text-sm shadow-none"
        : "w-72 max-w-full"}>
        <Select.Value className={fullWidth ? "min-w-0 truncate" : undefined}>
          {fullWidth ? devices.find((item) => item.id === value)?.name : undefined}
        </Select.Value>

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
