import { ListBox, Select } from "@heroui/react";
import { defineMessages, uiLanguages, type UiLocale } from "@/common/stores/uiLocaleStore";

const languageLabels = defineMessages({
  language: ["表示言語", "Display language", "显示语言", "표시 언어", "Anzeigesprache", "Idioma de la interfaz", "Langue d’affichage", "Lingua dell’interfaccia", "Язык интерфейса"],
});

export default function UiLanguageSelect({ locale, onLocaleChange, showLabel = false }: {
  locale: UiLocale;
  onLocaleChange: (locale: UiLocale) => void;
  showLabel?: boolean;
}) {
  const select = (
    <Select
      aria-label={languageLabels[locale].language}
      selectedKey={locale}
      onSelectionChange={(key) => {
        const language = uiLanguages.find((item) => item.id === key);
        if (language) onLocaleChange(language.id);
      }}
    >
      <Select.Trigger className="w-45 max-w-full">
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox items={uiLanguages}>
          {(language) => (
            <ListBox.Item id={language.id} textValue={language.name}>
              <span lang={language.id}>{language.name}</span>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
        </ListBox>
      </Select.Popover>
    </Select>
  );
  return showLabel ? (
    <>
      <h2 className="text-base font-bold">{languageLabels[locale].language}</h2>
      {select}
    </>
  ) : select;
}
