import LanguageSelect from "@/common/components/LanguageSelect";
import { useMicStore } from "@/features/stt/micStore";
import { useOtherAudioCapture } from "@/features/stt/useOtherAudioCapture";
import { Translation } from "@/features/translation/Translation";
import { useLanguageStore } from "@/features/translation/languageStore";
import { ArrowRightLeft } from "lucide-react";
import { useState } from "react";
import { isSpeechMonitorEnabled } from "@/features/tts/speechOutputs";
import ConversationSettings from "./ConversationSettings";
import ConversationComposer from "./ConversationComposer";

export default function Conversation() {
  const sourceLanguage = useLanguageStore(
    (state) => state.sourceLanguage,
  );

  const targetLanguage = useLanguageStore(
    (state) => state.targetLanguage,
  );

  const setSourceLanguage = useLanguageStore(
    (state) => state.setSourceLanguage,
  );

  const setTargetLanguage = useLanguageStore(
    (state) => state.setTargetLanguage,
  );
  const [captureEnabled, setCaptureEnabled] = useState(() => localStorage.getItem("otherAudioCaptureEnabled") === "true");
  const [monitorEnabled, setMonitorEnabled] = useState(isSpeechMonitorEnabled);
  const interimText = useMicStore((state) => state.interimText);
  const otherAudio = useOtherAudioCapture(targetLanguage, sourceLanguage, captureEnabled);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-button-muted text-button-text">
      <header className="z-10 w-full shrink-0 border-b border-button-border bg-button-surface px-4 py-3 shadow-secondary sm:px-6 sm:py-6 lg:px-12">
        <div className="mx-auto grid w-full max-w-md grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-4">
          <LanguageSelect value={sourceLanguage} onChange={setSourceLanguage} />

          <span aria-hidden="true">
              <ArrowRightLeft className="h-5 w-5 text-button-text/70 sm:h-6 sm:w-6" />
          </span>

          <LanguageSelect value={targetLanguage} onChange={setTargetLanguage} />
          <ConversationSettings
            captureEnabled={captureEnabled}
            monitorEnabled={monitorEnabled}
            onCaptureChange={(enabled) => {
              localStorage.setItem("otherAudioCaptureEnabled", String(enabled));
              setCaptureEnabled(enabled);
            }}
            onMonitorChange={(enabled) => {
              localStorage.setItem("ttsMonitorEnabled", String(enabled));
              setMonitorEnabled(enabled);
            }}
          />
        </div>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col px-4 sm:px-6 lg:px-8">
        <Translation
          sourceLanguage={sourceLanguage}
          targetLanguage={targetLanguage}
          interimText={interimText}
        />
        {otherAudio.enabled && otherAudio.notice && (
          <p role="alert" className="mx-auto mt-2 max-w-md text-sm text-red-700">{otherAudio.notice}</p>
        )}
      </div>

      <footer className="z-10 w-full shrink-0 border-t border-button-border bg-button-surface px-3 pt-3 pb-5 sm:px-6 sm:pt-4">
        <ConversationComposer sourceLanguage={sourceLanguage} targetLanguage={targetLanguage} />
      </footer>
    </div>
  );
}
