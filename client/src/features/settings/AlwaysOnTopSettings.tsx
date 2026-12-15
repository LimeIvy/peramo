import { useState } from "react";
import AppSwitch from "@/common/components/ui/switch";
import { defineMessages, type UiLocale } from "@/common/stores/uiLocaleStore";
import { readAlwaysOnTop, setAlwaysOnTop } from "./windowPreferences";

const labels = defineMessages({
  pin: ["最前面に固定", "Always on top", "始终置顶", "항상 위에 표시", "Immer im Vordergrund", "Siempre visible", "Toujours au premier plan", "Sempre in primo piano", "Поверх всех окон"],
  failed: ["最前面の設定を変更できませんでした。", "Could not change the window setting.", "无法更改窗口设置。", "창 설정을 변경하지 못했습니다.", "Die Fenstereinstellung konnte nicht geändert werden.", "No se pudo cambiar el ajuste de la ventana.", "Impossible de modifier le réglage de la fenêtre.", "Impossibile modificare l’impostazione della finestra.", "Не удалось изменить настройку окна."],
});

export default function AlwaysOnTopSettings({ locale, apply = setAlwaysOnTop }: {
  locale: UiLocale;
  apply?: (enabled: boolean) => Promise<void>;
}) {
  const [enabled, setEnabled] = useState(readAlwaysOnTop);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function change(value: boolean) {
    setPending(true);
    setFailed(false);
    try {
      await apply(value);
      setEnabled(value);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-2 rounded-3xl border border-button-border bg-button-surface p-5 shadow-secondary sm:p-6">
      <AppSwitch isSelected={enabled} isDisabled={pending} onChange={(value) => void change(value)}>
        {labels[locale].pin}
      </AppSwitch>
      {failed && <p role="alert" className="text-sm text-red-700">{labels[locale].failed}</p>}
    </section>
  );
}
