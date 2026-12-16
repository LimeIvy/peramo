import { useUiLocaleStore } from "@/common/stores/uiLocaleStore";
import { voiceLabels } from "./voiceLabels";
import { useState } from "react";
import AppButton from "@/common/components/ui/button";
import Stepper from "@/common/components/ui/stepper";
import type { VoiceProfile } from "./voiceProfiles";
import VoiceProfileList from "./VoiceProfileList";
import VoiceProfileRegistration from "./VoiceProfileRegistration";
import VoiceRegistrationPreparation, {
  type VoiceRegistrationSetup,
} from "./VoiceRegistrationPreparation";
import VoiceReading from "./VoiceReading";
import type { VoiceTake } from "./voiceCapture";
import { pickRecordingScript } from "./challenges";

export default function SoundClone() {
  const locale = useUiLocaleStore((state) => state.locale);
  const text = voiceLabels[locale];
  const steps = [text.prepare, text.record, text.register];
  const [isCreating, setIsCreating] = useState(false);
  const [preparation, setPreparation] = useState<VoiceRegistrationSetup | null>(null);
  const [script, setScript] = useState("");
  const [take, setTake] = useState<VoiceTake | null>(null);
  const [saved, setSaved] = useState<VoiceProfile | null>(null);
  const activeStep = saved ? steps.length : take ? 2 : preparation ? 1 : 0;

  function resetRecording() {
    setTake(null);
    setPreparation(null);
    setScript("");
  }

  function completeRegistration(profile: VoiceProfile) {
    setSaved(profile);
    resetRecording();
  }

  function returnToList() {
    setIsCreating(false);
    setSaved(null);
    resetRecording();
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
        <h1 className="text-2xl font-black">{text.createTitle}</h1>
        {activeStep === 0 && (
          <AppButton variant="secondary" onPress={returnToList}>{text.back}</AppButton>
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
            <h2 className="text-lg font-bold">{text.saved}</h2>
            <p role="status" className="text-sm text-slate-600 wrap-anywhere">{saved.name}</p>
            <AppButton variant="secondary" onPress={returnToList}>{text.back}</AppButton>
          </>
        ) : take ? (
          <VoiceProfileRegistration take={take} onSaved={completeRegistration} onCancel={() => setTake(null)} />
        ) : preparation ? (
          <VoiceReading
            setup={preparation}
            script={script}
            onComplete={setTake}
            onCancel={resetRecording}
          />
        ) : (
          <VoiceRegistrationPreparation onStart={(setup) => {
            setScript(pickRecordingScript(setup.language));
            setPreparation(setup);
          }} />
        )}
      </div>
    </section>
  );
}
