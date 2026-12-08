import ZonosServerCheck from "../tts/ZonosServerCheck";
import ZonosSpeechCheck from "../tts/ZonosSpeechCheck";

import ModelManager from "../translation/ModelManager";
export default function Settings() {
  return (
    <div>
      setting
      <ModelManager />
      <ZonosServerCheck />
      <ZonosSpeechCheck />
    </div>
  );
}
