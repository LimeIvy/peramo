import { ListBox, Select } from "@heroui/react";
import { defineMessages, uiLanguages, type UiLocale } from "@/common/stores/uiLocaleStore";

const languageLabels = defineMessages({
  language: ["表示言語", "Display language", "显示语言", "표시 언어", "Anzeigesprache", "Idioma de la interfaz", "Langue d’affichage", "Lingua dell’interfaccia", "Язык интерфейса"],
  appLanguage: ["アプリの言語", "App language", "应用语言", "앱 언어", "App-Sprache", "Idioma de la aplicación", "Langue de l’application", "Lingua dell’app", "Язык приложения"],
});

export default function UiLanguageSelect({ locale, onLocaleChange, showLabel = false, labelType = "language" }: {
  locale: UiLocale;
  onLocaleChange: (locale: UiLocale) => void;
  showLabel?: boolean;
  labelType?: keyof typeof languageLabels.ja;
}) {
  const label = languageLabels[locale][labelType];
  const select = (
    <Select
      aria-label={label}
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
      <h2 className="text-base font-bold">{label}</h2>
      {select}
    </>
  ) : select;
}
