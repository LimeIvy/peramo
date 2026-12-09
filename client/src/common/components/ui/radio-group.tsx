import { Description, Label, Radio, RadioGroup as HeroRadioGroup } from "@heroui/react";
import { Check } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/common/lib/utils";

type RadioOption<Value extends string> = {
  value: Value;
  title: ReactNode;
  content?: ReactNode;
  isDisabled?: boolean;
};

type RadioGroupProps<Value extends string> = {
  title: ReactNode;
  content?: ReactNode;
  options: readonly RadioOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  name?: string;
  isDisabled?: boolean;
};

export default function RadioGroup<Value extends string>({
  title,
  content,
  options,
  value,
  onChange,
  name,
  isDisabled,
}: RadioGroupProps<Value>) {
  const groupId = useId();

  return (
    <HeroRadioGroup
      className="gap-4 text-button-text [&_[data-slot=radio]]:mt-0"
      name={name}
      value={value}
      isDisabled={isDisabled}
      onChange={(nextValue) => {
        const option = options.find((entry) => entry.value === nextValue);
        if (option) onChange(option.value);
      }}
    >
      <Label className="text-xl font-black tracking-tight">{title}</Label>
      {content != null && <Description className="text-sm text-slate-600">{content}</Description>}

      <div className="divide-y divide-button-border overflow-hidden rounded-3xl border border-button-border bg-button-surface shadow-secondary">
        {options.map((option, index) => {
          const titleId = `${groupId}-${index}-title`;
          const contentId = `${groupId}-${index}-content`;
          const isSelected = value === option.value;

          return (
            <Radio
              key={option.value}
              value={option.value}
              isDisabled={option.isDisabled}
              aria-labelledby={titleId}
              aria-describedby={option.content == null ? undefined : contentId}
            >
              <Radio.Content className="min-h-22 w-full gap-2 px-3 py-5 text-base text-button-text data-[hovered=true]:bg-button-muted sm:gap-4 sm:px-6">
                <Radio.Control
                  className={cn(
                    "size-7 rounded-full",
                    isSelected
                      ? "border-0 bg-primary text-white shadow-[0_2px_0_var(--primary-shadow)]"
                      : "border border-button-border bg-button-muted shadow-none",
                  )}
                >
                  <Radio.Indicator>
                    <Check size={16} strokeWidth={3} className={isSelected ? undefined : "invisible"} />
                  </Radio.Indicator>
                </Radio.Control>
                <span className="min-w-0 space-y-1">
                  <span id={titleId} className="block font-bold leading-snug wrap-break-word">{option.title}</span>
                  {option.content != null && (
                    <span id={contentId} className="block text-[13px] font-medium leading-5 wrap-break-word text-slate-600">
                      {option.content}
                    </span>
                  )}
                </span>
              </Radio.Content>
            </Radio>
          );
        })}
      </div>
    </HeroRadioGroup>
  );
}
