import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, CircleHelp, Headphones, Mic, Volume2 } from "lucide-react";
import AudioDeviceSelect from "@/common/components/AudioDeviceSelect";
import type { UiLocale } from "@/common/stores/uiLocaleStore";
import { getMonitorOutput, isSpeechMonitorEnabled } from "@/features/tts/speechOutputs";
import AudioThresholdTest from "./AudioThresholdTest";

const labels = {
  ja: {
    title: "音声設定",
    microphone: "マイク",
    microphoneHelp: "自分の声を取り込むデバイス",
    primary: "音声の出力先",
    primaryHelp: "翻訳した自分の声を流すデバイス",
    monitor: "スピーカー(相手の音声)",
    system: "システムの既定",
    missing: "未接続のデバイス",
    error: "出力デバイスを取得できませんでした。マイクのアクセス許可を確認してください。",
    helpTitle: "通話相手に翻訳音声を届けるには？",
    helpSteps: [
      "Peramo の「音声の出力先」で VB-CABLE の CABLE Input を選びます。",
      "通話アプリのマイク設定で CABLE Output を選びます。",
    ],
    helpMonitor: "通話アプリと同じスピーカーを選択してください。",
  },
  en: {
    title: "Audio settings",
    microphone: "Microphone",
    microphoneHelp: "Device that captures your voice",
    primary: "Audio output",
    primaryHelp: "Device that plays your translated speech",
    monitor: "Speaker (other person's audio)",
    system: "System default",
    missing: "Unavailable device",
    error: "Could not list output devices. Check microphone access.",
    helpTitle: "How do I send translated speech to my call?",
    helpSteps: [
      "In Peramo, select VB-CABLE's CABLE Input under Audio output.",
      "In your call app, select CABLE Output as the microphone.",
    ],
    helpMonitor: "Choose the same speaker as in your call app.",
  },
};

export type OutputDevice = Pick<MediaDeviceInfo, "deviceId" | "label">;

export default function OutputSettings({ locale, microphone, sampleDevices }: {
  locale: UiLocale;
  microphone: ReactNode;
  sampleDevices?: OutputDevice[];
}) {
  const t = labels[locale];
  const [devices, setDevices] = useState<OutputDevice[]>(sampleDevices ?? []);
  const [hasNamedOutputs, setHasNamedOutputs] = useState(false);
  const requestedAccess = useRef(false);
  const [failed, setFailed] = useState(false);
  const [primary, setPrimary] = useState(() => localStorage.getItem("ttsOutputDevice") ?? "");
  const [monitor, setMonitor] = useState(getMonitorOutput);

  async function refresh(requestAccess = false) {
    let stream: MediaStream | undefined;
    try {
      // Chromium reveals additional outputs after microphone permission is granted.
      if (requestAccess) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      const found = await navigator.mediaDevices.enumerateDevices();
      setHasNamedOutputs(found.some((device) => device.kind === "audiooutput" && Boolean(device.label)));
      setDevices(found.filter((d) => d.kind === "audiooutput" && d.deviceId && d.deviceId !== "default"));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
    }
  }

  useEffect(() => {
    if (sampleDevices) return;
    const reload = () => void refresh();
    reload();
    navigator.mediaDevices?.addEventListener("devicechange", reload);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", reload);
  }, [sampleDevices]);

  function handleOutputOpen(isOpen: boolean) {
    if (!isOpen || sampleDevices || hasNamedOutputs || requestedAccess.current) return;
    requestedAccess.current = true;
    void refresh(true);
  }

  const outputs = [
    { label: t.monitor, help: t.helpMonitor, value: monitor, icon: Headphones, change: (id: string) => {
      localStorage.setItem("ttsMonitorEnabled", String(isSpeechMonitorEnabled()));
      localStorage.setItem("ttsMonitorDevice", id);
      setMonitor(id);
    } },
    { label: t.primary, help: t.primaryHelp, value: primary || "default", icon: Volume2, change: (id: string) => {
      const savedId = id === "default" ? "" : id;
      localStorage.setItem("ttsOutputDevice", savedId);
      setPrimary(savedId);
    } },
  ];

  return (
    <div className="space-y-3">
      <section className="rounded-[1.25rem] border border-button-border bg-button-surface p-4">
        <h2 className="mb-4 text-base font-bold">{t.title}</h2>
        <div className="divide-y divide-button-border/70">
          <div className="space-y-1.5 pb-6">
            <h3 className="flex items-center gap-1.5 text-sm font-bold"><Mic aria-hidden="true" className="size-4" />{t.microphone}</h3>
            <p className="text-sm text-neutral-600">{t.microphoneHelp}</p>
            {microphone}
          </div>
          {outputs.map(({ label, help, value, icon: Icon, change }) => {
            const options = [
              { id: "default", name: t.system },
              ...devices.map((device, index) => ({
                id: device.deviceId,
                name: device.label || `${t.primary} ${index + 1}`,
              })),
            ];
            if (!options.some((option) => option.id === value)) {
              options.push({ id: value, name: t.missing });
            }
            return (
              <div key={label} className="space-y-1.5 py-6 last:pb-0">
                <h3 className="flex items-center gap-1.5 text-sm font-bold"><Icon aria-hidden="true" className="size-4" />{label}</h3>
                <p className="text-sm text-neutral-600">{help}</p>
                <AudioDeviceSelect devices={options} value={value} label={label} icon={Icon} onChange={change} onOpenChange={handleOutputOpen} fullWidth />
                {Icon === Headphones && (
                  <AudioThresholdTest
                    key={value}
                    locale={locale}
                    label={locale === "ja" ? "スピーカー" : "Speaker"}
                    source="output"
                    deviceId={value}
                    outputLabel={devices.find((device) => device.deviceId === value)?.label}
                  />
                )}
              </div>
            );
          })}
        </div>
        {failed && <p role="alert" className="mt-2 text-sm text-red-700">{t.error}</p>}
      </section>
      <details className="group rounded-[1.25rem] border border-button-border bg-button-surface">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-[1.25rem] px-4 py-3.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary-shadow [&::-webkit-details-marker]:hidden">
          <CircleHelp aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
          <span className="flex-1">{t.helpTitle}</span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
        </summary>
        <ol className="list-decimal space-y-1 border-t border-button-border px-4 py-3 pl-9 text-sm">
          {t.helpSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </details>
    </div>
  );
}
