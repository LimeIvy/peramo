import { Label, Switch, type SwitchProps } from "@heroui/react";
import type { ReactNode } from "react";

type AppSwitchProps = Pick<SwitchProps, "isSelected" | "onChange" | "isDisabled"> & {
  children: ReactNode;
};

export default function AppSwitch({ children, ...props }: AppSwitchProps) {
  return (
    <Switch
      {...props}
      className="w-full [--switch-control-bg-checked:var(--primary)] [--switch-control-bg-checked-hover:var(--primary-hover)]"
    >
      <Switch.Content className="w-full justify-between gap-4 rounded-lg px-1 py-2 text-left">
        <Label className="min-w-0 text-sm font-medium leading-relaxed text-button-text">{children}</Label>
        <Switch.Control className="shrink-0">
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Content>
    </Switch>
  );
}
