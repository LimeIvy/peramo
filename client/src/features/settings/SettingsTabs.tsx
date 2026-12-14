import { Captions, Mic, Settings2, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import { defineMessages, type UiLocale } from "@/common/stores/uiLocaleStore";
import { Tabs } from "@/common/components/ui/tabs";

const sections = [
  { id: "general", icon: Settings2 },
  { id: "devices", icon: Mic },
  { id: "transcription", icon: Captions },
  { id: "speech", icon: Volume2 },
] as const;

const labels = defineMessages({
  categories: [
    "設定カテゴリ",
    "Settings categories",
    "设置类别",
    "설정 카테고리",
    "Einstellungskategorien",
    "Categorías de ajustes",
    "Catégories de réglages",
    "Categorie delle impostazioni",
    "Разделы настроек",
  ],
  general: ["全般", "General", "常规", "일반", "Allgemein", "General", "Général", "Generali", "Общие"],
  devices: ["デバイス", "Devices", "设备", "장치", "Geräte", "Dispositivos", "Appareils", "Dispositivi", "Устройства"],
  transcription: ["文字おこし", "Transcription", "转写", "받아쓰기", "Transkription", "Transcripción", "Transcription", "Trascrizione", "Расшифровка"],
  speech: ["読み上げ", "Speech", "朗读", "읽어주기", "Vorlesen", "Lectura", "Lecture", "Lettura", "Озвучивание"],
});

export type SettingsSection = (typeof sections)[number]["id"];

type SettingsTabsProps = {
  panels: Record<SettingsSection, ReactNode>;
  defaultSelectedKey?: SettingsSection;
  locale?: UiLocale;
};

export default function SettingsTabs({
  panels,
  defaultSelectedKey = "general",
  locale = "ja",
}: SettingsTabsProps) {
  const text = labels[locale];

  return (
    <Tabs className="@container w-full text-button-text" defaultSelectedKey={defaultSelectedKey}>
      <Tabs.ListContainer className="w-full rounded-[1.25rem] border border-button-border bg-button-surface shadow-secondary">
        <Tabs.List aria-label={text.categories} className="w-full gap-0.5 p-1.5 @min-[30rem]:gap-1 @min-[30rem]:p-2">
          {sections.map(({ id, icon: Icon }) => (
            <Tabs.Tab
              id={id}
              key={id}
              className="h-12 min-w-0 flex-1 gap-1.5 rounded-button px-0.5 text-xs font-bold text-button-text transition-none aria-selected:text-white data-[focus-visible=true]:text-white @min-[30rem]:px-2 @min-[30rem]:text-sm"
            >
              <Icon aria-hidden="true" size={18} className="hidden shrink-0 @min-[30rem]:block" />
              <span className="min-w-0 whitespace-normal wrap-anywhere leading-tight">{text[id]}</span>
              <Tabs.Indicator className="rounded-button bg-primary shadow-primary transition-none" />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>

      {sections.map(({ id }) => (
        <Tabs.Panel
          id={id}
          key={id}
          shouldForceMount={id === "general"}
          className="mt-4 rounded-3xl p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-shadow data-[inert=true]:hidden"
        >
          {panels[id]}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}
