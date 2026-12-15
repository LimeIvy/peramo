import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { useUiMessages } from "@/common/data/uiMessages";
import { ListBox, Select } from "@heroui/react";
import { speechLanguageName, speechLanguages, type SpeechLanguage, type SpeechLanguageCode } from "@/common/data/speechLanguages";

type LanguageOption = Omit<SpeechLanguage, "name"> & { name: string };

type LanguageSelectProps = {
  value: SpeechLanguageCode;
  onChange: (language: SpeechLanguageCode) => void;
  ariaLabel?: string;
  isDisabled?: boolean;
};

function LanguageSelect({ value, onChange, ariaLabel, isDisabled }: LanguageSelectProps) {

  const locale = useUiLocaleStore((state) => state.locale);
  const labels = useUiMessages();
  const languages = speechLanguages.map((item) => ({ ...item, name: speechLanguageName(item.code, locale) }));
  return (
    <Select<LanguageOption, "single">
      aria-label={ariaLabel ?? labels.language}
      isDisabled={isDisabled}
      placeholder={labels.selectLanguage}
      selectedKey={value}
      onSelectionChange={(key) => {
        const language = speechLanguages.find((item) => item.code === key);
        if (language) onChange(language.code);
      }}
    >
      <Select.Trigger className="w-45 max-w-full">
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>

      <Select.Popover>
        <ListBox<LanguageOption> items={languages}>
          {(item) => (
            <ListBox.Item id={item.code} textValue={item.name}>
              <span className="flex items-center gap-2">
                <img
                  alt=""
                  className="h-4 w-6 shrink-0 rounded-sm object-cover"
                  src={item.flag}
                />
                <span>{item.name}</span>
              </span>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export default LanguageSelect;
