import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import AppButton from "@/common/components/ui/button";

type ZonosStatus =
  | { status: "stopped" }
  | { status: "starting" }
  | { status: "ready"; baseUrl: string; generation: number }
  | { status: "failed"; message: string };

function getZonosStatus() {
  return invoke<ZonosStatus>("get_zonos_server_status");
}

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
    <section aria-label="ZONOS3の接続確認" className="space-y-3 p-4">
      <div className="flex flex-wrap gap-2">
        <AppButton
          isDisabled={isPending}
          onPress={() => void run(startZonosAndWait)}
        >
          起動して準備を待つ
        </AppButton>
        <AppButton
          isDisabled={isPending}
          onPress={() => void run(getZonosStatus)}
        >
          状態を確認
        </AppButton>
        <AppButton
          isDisabled={isPending}
          onPress={() => void run(stopZonosAndCheck)}
        >
          停止
        </AppButton>
      </div>
      <div aria-live="polite">
        {isPending && <p>処理中…</p>}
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
