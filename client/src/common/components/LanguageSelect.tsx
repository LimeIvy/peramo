import { ListBox, Select } from "@heroui/react";
import { speechLanguages, type SpeechLanguage, type SpeechLanguageCode } from "@/common/data/speechLanguages";

type LanguageSelectProps = {
  value: SpeechLanguageCode;
  onChange: (language: SpeechLanguageCode) => void;
};

function LanguageSelect({ value, onChange }: LanguageSelectProps) {

  return (
    <Select<SpeechLanguage, "single">
      aria-label="言語"
      placeholder="言語を選択"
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
        <ListBox<SpeechLanguage> items={speechLanguages}>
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
