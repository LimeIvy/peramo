import { useEffect, useState } from "react";
import { Headphones, Volume2 } from "lucide-react";
import AudioDeviceSelect from "@/common/components/AudioDeviceSelect";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import { getMonitorOutput, isSpeechMonitorEnabled } from "@/features/tts/speechOutputs";

const labels = {
  ja: {
    primary: "自分の翻訳音声の送信先",
    monitor: "相手の音声が流れる出力デバイス",
    capture: "このデバイスから相手の音声を文字起こし・翻訳する",
    listen: "このデバイスでも自分の翻訳音声を聞く",
    system: "システムの既定",
    missing: "未接続のデバイス",
    refresh: "デバイス一覧を更新",
    error: "出力デバイスを取得できませんでした。マイクのアクセス許可を確認してください。",
    helpTitle: "VB-CABLE で通話相手に生成音声を届ける",
    helpSteps: [
      "Peramo の「自分の翻訳音声の送信先」で CABLE Input を選びます。",
      "通話アプリのマイク設定で CABLE Output を選びます。",
    ],
    helpMonitor: "通話アプリのスピーカーと同じデバイスを選んでください。会話画面でその出力音声を取り込み、自分の翻訳音声の再生中は取り込みを一時停止します。",
  },
  en: {
    primary: "Send my translated speech to",
    monitor: "Output device for the other person's audio",
    capture: "Transcribe and translate audio from this device",
    listen: "Also play my translated speech on this device",
    system: "System default",
    missing: "Unavailable device",
    refresh: "Refresh device list",
    error: "Could not list output devices. Check microphone access.",
    helpTitle: "Send generated speech to your call with VB-CABLE",
    helpSteps: [
      "In Peramo, select CABLE Input under Send my translated speech to.",
      "In your call app, select CABLE Output as the microphone.",
    ],
    helpMonitor: "Choose the same speaker device as in your call app. Audio is captured on the conversation screen and pauses while your translated speech plays.",
  },
};

export default function OutputSettings({ locale, sampleDevices }: { locale: UiLocale; sampleDevices?: Pick<MediaDeviceInfo, "deviceId" | "label">[] }) {
  const t = labels[locale];
  const [devices, setDevices] = useState<Pick<MediaDeviceInfo, "deviceId" | "label">[]>(sampleDevices ?? []);
  const [failed, setFailed] = useState(false);
  const [primary, setPrimary] = useState(() => localStorage.getItem("ttsOutputDevice") ?? "");
  const [monitor, setMonitor] = useState(getMonitorOutput);
  const [listen, setListen] = useState(isSpeechMonitorEnabled);
  const [capture, setCapture] = useState(() => localStorage.getItem("otherAudioCaptureEnabled") === "true");

  async function refresh(requestAccess = false) {
    try {
      // Chromium reveals additional outputs after microphone permission is granted.
      if (requestAccess) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }
      const found = await navigator.mediaDevices.enumerateDevices();
      setDevices(found.filter((d) => d.kind === "audiooutput" && d.deviceId && d.deviceId !== "default"));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    if (sampleDevices) return;
    const reload = () => void refresh();
    reload();
    navigator.mediaDevices?.addEventListener("devicechange", reload);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", reload);
  }, [sampleDevices]);

  return (
    <section className="space-y-4 rounded-3xl border border-button-border bg-button-surface p-5 shadow-secondary sm:p-6">
      {[false, true].map((additional) => {
        const label = additional ? t.monitor : t.primary;
        const value = additional ? monitor : primary || "default";
        const options = [{ id: "default", name: t.system }];
        options.push(...devices.map((device, index) => ({
          id: device.deviceId,
          name: device.label || `${t.primary} ${index + 1}`,
        })));
        if (!options.some((option) => option.id === value)) {
          options.push({ id: value, name: t.missing });
        }
        return (
          <div key={label} className="space-y-2">
            <p className="font-bold">{label}</p>
            <AudioDeviceSelect
              devices={options}
              value={value}
              label={label}
              icon={additional ? Headphones : Volume2}
              onChange={(id) => {
                const savedId = !additional && id === "default" ? "" : id;
                if (additional) localStorage.setItem("ttsMonitorEnabled", String(listen));
                localStorage.setItem(additional ? "ttsMonitorDevice" : "ttsOutputDevice", savedId);
                (additional ? setMonitor : setPrimary)(savedId);
              }}
            />
            {additional && (
              <>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={capture}
                    onChange={(event) => {
                      setCapture(event.target.checked);
                      localStorage.setItem("otherAudioCaptureEnabled", String(event.target.checked));
                    }} />
                  {t.capture}
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={listen}
                    onChange={(event) => {
                      setListen(event.target.checked);
                      localStorage.setItem("ttsMonitorEnabled", String(event.target.checked));
                    }} />
                  {t.listen}
                </label>
                <p className="text-sm">{t.helpMonitor}</p>
              </>
            )}
          </div>
        );
      })}
      <button type="button" className="text-sm font-bold underline" onClick={() => sampleDevices ? setDevices(sampleDevices) : void refresh(true)}>{t.refresh}</button>
      {failed && <p role="alert" className="text-sm text-red-700">{t.error}</p>}
      <div className="space-y-2 text-sm">
        <p className="font-bold">{t.helpTitle}</p>
        <ol className="list-decimal space-y-1 pl-5">
          {t.helpSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </div>
    </section>
  );
}
