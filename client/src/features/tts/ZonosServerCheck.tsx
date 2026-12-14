import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { ttsLabels } from "./ttsLabels";
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import AppButton from "@/common/components/ui/button";
import { getZonosStatus } from "./zonosServer";

type ZonosStatus = Awaited<ReturnType<typeof getZonosStatus>>;

async function startZonosAndWait(): Promise<ZonosStatus> {
  await invoke<void>("start_zonos_server");

  while (true) {
    const result = await getZonosStatus();
    if (result.status !== "starting") return result;

    await new Promise<void>((resolve) => window.setTimeout(resolve, 500));
  }
}

async function stopZonosAndCheck(): Promise<ZonosStatus> {
  await invoke<void>("stop_zonos_server");
  return getZonosStatus();
}

export default function ZonosServerCheck() {
  const labels = ttsLabels[useUiLocaleStore((state) => state.locale)];
  const [result, setResult] = useState<ZonosStatus | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<ZonosStatus>) {
    setIsPending(true);
    setError(null);
    setResult(null);

    try {
      setResult(await action());
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      setError(message);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <section aria-label={labels.serverCheck} className="space-y-3 p-4">
      <div className="flex flex-wrap gap-2">
        <AppButton
          isDisabled={isPending}
          onPress={() => void run(startZonosAndWait)}
        >
          {labels.startWait}
        </AppButton>
        <AppButton
          isDisabled={isPending}
          onPress={() => void run(getZonosStatus)}
        >
          {labels.status}
        </AppButton>
        <AppButton
          isDisabled={isPending}
          onPress={() => void run(stopZonosAndCheck)}
        >
          {labels.stop}
        </AppButton>
      </div>
      <div aria-live="polite">
        {isPending && <p>{labels.pending}</p>}
        {error && <p>{error}</p>}
        {result && (
          <pre className="whitespace-pre-wrap">
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </div>
    </section>
  );
}
