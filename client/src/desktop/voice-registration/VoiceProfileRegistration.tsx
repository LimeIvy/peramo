import { Spinner } from "@heroui/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import AppButton from "@/common/components/ui/button";
import { saveVoiceProfile, type VoiceProfile } from "@/common/tts/voiceProfiles";
import { extractZonosEmbedding } from "@/common/tts/zonosApi";
import { getReadyZonos } from "@/common/tts/zonosServer";
import { buildReferenceWav } from "./referenceAudio";
import type { VoiceTake } from "./voiceCapture";

type VoiceProfileRegistrationProps = {
  takes: VoiceTake[];
  onSaved: (profile: VoiceProfile) => void;
  onCancel: () => void;
};

export default function VoiceProfileRegistration({ takes, onSaved, onCancel }: VoiceProfileRegistrationProps) {
  const [name, setName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => {
    request.current?.abort();
  }, []);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    const trimmedName = name.trim();
    if (!trimmedName || Array.from(trimmedName).length > 40 || /\p{Cc}/u.test(trimmedName)) {
      setError("プロファイル名を1〜40文字で入力してください。");
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(120_000)]);
    setIsSaving(true);
    setError(null);
    try {
      const { baseUrl } = await getReadyZonos();
      signal.throwIfAborted();
      const embedding = await extractZonosEmbedding(baseUrl, trimmedName, buildReferenceWav(takes), signal);
      signal.throwIfAborted();
      const profile = await saveVoiceProfile(trimmedName, embedding);
      if (!controller.signal.aborted) onSaved(profile);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof DOMException && cause.name === "TimeoutError"
          ? "ZONOS3への登録がタイムアウトしました。もう一度お試しください。"
          : cause instanceof Error ? cause.message : String(cause));
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setIsSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void register(event)}>
      <h2 className="text-lg font-bold">音声プロファイルを登録</h2>
      <p className="text-sm text-slate-600">{takes.length}文の読み上げを確認しました。</p>
      <div className="space-y-2">
        <label className="block text-sm font-semibold" htmlFor="voice-profile-name">プロファイル名</label>
        <input
          id="voice-profile-name"
          className="h-12 w-full max-w-sm rounded-button border border-button-border bg-button-surface px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-shadow"
          value={name}
          placeholder="自分の声"
          maxLength={80}
          autoComplete="off"
          aria-describedby="voice-profile-name-help"
          disabled={isSaving}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
        />
        <p id="voice-profile-name-help" className="text-sm text-slate-600">1〜40文字で入力してください。</p>
      </div>
      {isSaving && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Spinner aria-hidden="true" size="sm" color="current" />
          音声プロファイルを登録中…
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-700 wrap-anywhere">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <AppButton type="submit" isDisabled={!name.trim() || isSaving}>登録して保存</AppButton>
        <AppButton type="button" variant="secondary" isDisabled={isSaving} onPress={onCancel}>録音を破棄して戻る</AppButton>
      </div>
    </form>
  );
}
