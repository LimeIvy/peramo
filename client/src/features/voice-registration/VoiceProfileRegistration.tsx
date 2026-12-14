import VoiceErrorMessage, { type VoiceError } from "./VoiceError";
import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { voiceLabels } from "./voiceLabels";
import { Spinner } from "@heroui/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import AppButton from "@/common/components/ui/button";
import { extractZonosEmbedding } from "@/features/tts/zonosApi";
import { getReadyZonos } from "@/features/tts/zonosServer";
import { buildReferenceWav } from "./referenceAudio";
import type { VoiceTake } from "./voiceCapture";
import { saveVoiceProfile, type VoiceProfile } from "./voiceProfiles";

type VoiceProfileRegistrationProps = {
  take: VoiceTake;
  onSaved: (profile: VoiceProfile) => void;
  onCancel: () => void;
};

export default function VoiceProfileRegistration({ take, onSaved, onCancel }: VoiceProfileRegistrationProps) {
  const locale = useUiLocaleStore((state) => state.locale);
  const text = voiceLabels[locale];
  const [name, setName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<VoiceError | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => {
    request.current?.abort();
  }, []);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    const trimmedName = name.trim();
    if (!trimmedName || Array.from(trimmedName).length > 40 || /\p{Cc}/u.test(trimmedName)) {
      setError(text.nameHint);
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
      const embedding = await extractZonosEmbedding(baseUrl, trimmedName, buildReferenceWav(take), signal);
      signal.throwIfAborted();
      const profile = await saveVoiceProfile(trimmedName, embedding);
      if (!controller.signal.aborted) onSaved(profile);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof DOMException && cause.name === "TimeoutError"
          ? text.saveTimeout
          : cause instanceof Error ? cause.message : { detail: String(cause) });
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setIsSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void register(event)}>
      <h2 className="text-lg font-bold">{text.saveTitle}</h2>
      <div className="space-y-2">
        <label className="block text-sm font-semibold" htmlFor="voice-profile-name">{text.profileName}</label>
        <input
          id="voice-profile-name"
          className="h-12 w-full max-w-sm rounded-button border border-button-border bg-button-surface px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-shadow"
          value={name}
          placeholder={text.myVoice}
          maxLength={80}
          autoComplete="off"
          aria-describedby="voice-profile-name-help"
          disabled={isSaving}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
        />
        <p id="voice-profile-name-help" className="text-sm text-slate-600">{text.nameHint}</p>
      </div>
      {isSaving && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Spinner aria-hidden="true" size="sm" color="current" />
          {text.saving}
        </p>
      )}
      {error && <VoiceErrorMessage error={error} summary={text.profileError} />}
      <div className="flex flex-wrap gap-3">
        <AppButton type="submit" isDisabled={!name.trim() || isSaving}>{text.save}</AppButton>
        <AppButton type="button" variant="secondary" isDisabled={isSaving} onPress={onCancel}>{text.retryRecording}</AppButton>
      </div>
    </form>
  );
}
