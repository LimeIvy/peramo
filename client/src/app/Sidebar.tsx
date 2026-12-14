import { useUiMessages } from "@/common/data/uiMessages";
import { useLocation, useNavigate } from "react-router-dom";
import { MessageCircle, BookOpen, Mic, Settings } from "lucide-react";
import { Tabs } from "../common/components/ui/tabs";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";

const items = [
  { to: "/conversation", label: "chat", icon: MessageCircle },
  { to: "/study", label: "study", icon: BookOpen },
  { to: "/sound-clone", label: "voices", icon: Mic },
  { to: "/settings", label: "settings", icon: Settings },
] as const;

export default function Sidebar({ inert = false }: { inert?: boolean }) {
  const locale = useUiLocaleStore((state) => state.locale);
  const labels = useUiMessages();
  const location = useLocation();
  const navigate = useNavigate();
  const selectedTab =
    items.find(
      ({ to }) =>
        location.pathname === to ||
        (to === "/settings" && location.pathname.startsWith("/settings/")),
    )?.to ?? "/conversation";

  return (
    <aside inert={inert} lang={locale} className="w-52 shrink-0 overflow-y-auto border-r border-[#DDEBE8] bg-white p-4 [&:lang(de)]:w-60 [&:lang(it)]:w-60">
      <div className="flex items-center justify-center gap-2 mt-2 mb-8">
        <img
          alt=""
          className="h-12 w-12 rounded-full ml-1"
          src={`/icon512_maskable.png`}
        />
        <h1 className="text-3xl font-bold">Peramo</h1>
      </div>

      <nav>
        <Tabs
          className="w-full max-w-lg [&>.tabs__list-container]:border-0"
          align="start"
          orientation="vertical"
          selectedKey={selectedTab}
          onSelectionChange={(key) => navigate(String(key))}
          variant="secondary"
        >
          <Tabs.ListContainer>
            <Tabs.List aria-label={labels.nav} className="gap-4">
              {items.map(({ to, label, icon: Icon }) => (
                <Tabs.Tab
                  className="flex w-full justify-start rounded-2xl px-3 py-6 text-left text-lg text-[#687A99] data-[selected=true]:font-semibold data-[selected=true]:text-[#168B73]"
                  id={to}
                  key={to}
                >
                  <div className="flex w-full items-center justify-start gap-3">
                    <Icon aria-hidden="true" size={32} className="shrink-0" />
                    <span className="min-w-0 whitespace-normal text-left wrap-anywhere">{labels[label]}</span>
                    {to === selectedTab && (
                      <Tabs.Indicator className="bg-primary" />
                    )}
                  </div>
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
      </nav>
    </aside>
  );
}
