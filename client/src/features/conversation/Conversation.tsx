import LanguageSelect from "@/common/components/LanguageSelect";
import AudioSettings from "@/features/stt/AudioSettings";
import { useOtherAudioCapture } from "@/features/stt/useOtherAudioCapture";
import { Translation } from "@/features/translation/Translation";
import { useLanguageStore } from "@/features/translation/languageStore";
import { ArrowRightLeft } from "lucide-react";
import { useState } from "react";
import { isSpeechMonitorEnabled } from "@/features/tts/speechOutputs";
import ConversationSettings from "./ConversationSettings";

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
  const otherAudio = useOtherAudioCapture(targetLanguage, sourceLanguage, captureEnabled);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      <header
        className="sticky top-0 z-10 w-full bg-white px-4 py-3 shadow-sm sm:px-6 sm:py-6
  lg:px-12"
      >
        <div className="mx-auto grid w-full max-w-md grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-4">
          <LanguageSelect value={sourceLanguage} onChange={setSourceLanguage} />

          <span aria-hidden="true">
              <ArrowRightLeft className="h-5 w-5 text-gray-500 sm:h-6 sm:w-6" />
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

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
          <Translation
            sourceLanguage={sourceLanguage}
            targetLanguage={targetLanguage}
            interimText=""
          />
          {otherAudio.enabled && otherAudio.notice && (
            <p role="alert" className="mx-auto mt-2 max-w-md text-sm text-red-700">{otherAudio.notice}</p>
          )}
        </div>
      </main>

      <footer className="sticky bottom-0 z-10 h-20 shrink-0 w-full border-t bg-white px-4 py-3 flex items-center justify-center shadow-sm sm:h-24 sm:px-6 sm:py-4">
        <AudioSettings language={sourceLanguage} />
      </footer>
    </div>
  );
}
