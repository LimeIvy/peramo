import { useState } from "react";
import AppButton from "@/common/components/ui/button";
import Stepper from "@/common/components/ui/stepper";
import type { VoiceProfile } from "@/common/tts/voiceProfiles";
import VoiceProfileList from "@/desktop/voice-registration/VoiceProfileList";
import VoiceProfileRegistration from "@/desktop/voice-registration/VoiceProfileRegistration";
import VoiceRegistrationPreparation, {
  type VoiceRegistrationSetup,
} from "@/desktop/voice-registration/VoiceRegistrationPreparation";
import VoiceReading from "@/desktop/voice-registration/VoiceReading";
import type { VoiceTake } from "@/desktop/voice-registration/voiceCapture";

const steps = ["準備", "読み上げ", "登録"];

export default function SoundClone() {
  const [isCreating, setIsCreating] = useState(false);
  const [preparation, setPreparation] = useState<VoiceRegistrationSetup | null>(null);
  const [takes, setTakes] = useState<VoiceTake[] | null>(null);
  const [saved, setSaved] = useState<VoiceProfile | null>(null);
  const activeStep = saved ? steps.length : takes ? 2 : preparation ? 1 : 0;

  function discardTakes() {
    setTakes(null);
    setPreparation(null);
  }

  function completeRegistration(profile: VoiceProfile) {
    setSaved(profile);
    discardTakes();
  }

  function returnToList() {
    setIsCreating(false);
    setSaved(null);
    discardTakes();
  }

  if (!isCreating) {
    return (
      <section className="mx-auto w-full max-w-2xl p-6 text-button-text">
        <VoiceProfileList onCreate={() => setIsCreating(true)} />
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-2xl space-y-6 p-6 text-button-text">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">音声プロファイルを作成</h1>
        {activeStep === 0 && (
          <AppButton variant="secondary" onPress={returnToList}>一覧に戻る</AppButton>
        )}
      </div>

      <Stepper
        steps={steps.length}
        activeStep={activeStep}
        descriptions={steps}
        className="[&>ol]:w-full"
      />

      <div className="space-y-4 rounded-button border border-button-border bg-button-surface p-5 shadow-secondary">
        {saved ? (
          <>
            <h2 className="text-lg font-bold">音声プロファイルを保存しました</h2>
            <p role="status" className="text-sm text-slate-600 wrap-anywhere">{saved.name}</p>
            <AppButton variant="secondary" onPress={returnToList}>一覧に戻る</AppButton>
          </>
        ) : takes ? (
          <VoiceProfileRegistration takes={takes} onSaved={completeRegistration} onCancel={discardTakes} />
        ) : preparation ? (
          <VoiceReading
            setup={preparation}
            onComplete={setTakes}
            onCancel={() => setPreparation(null)}
          />
        ) : (
          <VoiceRegistrationPreparation onStart={setPreparation} />
        )}
      </div>
    </section>
  );
}
