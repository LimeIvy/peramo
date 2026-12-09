import ZonosServerCheck from "../tts/ZonosServerCheck";
import ZonosSpeechCheck from "../tts/ZonosSpeechCheck";
import WhisperModelSettings from "../stt/WhisperModelSettings";

import ModelManager from "../translation/ModelManager";
export default function Settings() {
  return (
    <div>
      setting
      <WhisperModelSettings />
      <ModelManager />
      <ZonosServerCheck />
      {import.meta.env.DEV && <ZonosSpeechCheck />}
    </div>
  );
}
