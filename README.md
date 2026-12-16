# Peramo

[![Official website](https://img.shields.io/badge/Website-peramo.app-147D65?style=flat-square)](https://peramo.app/en) [![Download on BOOTH](https://img.shields.io/badge/Download-BOOTH-C53640?style=flat-square)](https://yuthirime.booth.pm/items/9401791) [![Latest release](https://img.shields.io/github/v/release/LimeIvy/peramo?label=Release&style=flat-square)](https://github.com/LimeIvy/peramo/releases/latest)

**English** · [日本語](docs/readmes/README.ja.md) · [简体中文](docs/readmes/README.zh.md) · [한국어](docs/readmes/README.ko.md) · [Deutsch](docs/readmes/README.de.md) · [Español](docs/readmes/README.es.md) · [Français](docs/readmes/README.fr.md) · [Italiano](docs/readmes/README.it.md) · [Русский](docs/readmes/README.ru.md)

[![Peramo. Click to watch the demo](docs/media/peramo-banner.png)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

Peramo is a Windows 11 (64-bit) application for real-time speech translation and language practice. It transcribes microphone input, translates it into the selected language, and synthesizes speech from the translation. Saved utterances can be reused for pronunciation and vocabulary practice.

### Features

- **Conversation** — Review the transcript and translation. Selected words can be hidden in the translation and revealed on demand for recall practice.
- **Practice** — Select a saved utterance, listen to a reference pronunciation, record your own speech, and play it back for comparison. Frequently used phrases can be bookmarked.
- **Voice cloning** — Record a voice sample and register it as a profile. ZONOS3-Mini uses the profile to synthesize translated speech in a voice similar to the recording.
- **Audio routing** — Select the microphone and playback device in Settings. To send translated speech into a call, route Peramo’s output to the calling app’s microphone input through a virtual audio device such as VB-CABLE.

### Setup and processing

1. Get the Windows installer from [BOOTH](https://yuthirime.booth.pm/items/9401791) or [GitHub Releases](https://github.com/LimeIvy/peramo/releases). If you downloaded a ZIP, extract it before running the installer.
2. Start Peramo and download the models when prompted. Initial setup requires an internet connection and about 2.8 GB of free disk space for the models.
3. Choose your microphone in **Settings → Devices**, then select the languages in **Conversation**. To send translated speech to a call, connect Peramo’s output to the calling app’s microphone input using a virtual audio device such as VB-CABLE.

Speech recognition (Whisper Small, Medium, or Large v3 Turbo), translation (PLaMo 3 Translate 0.8B), and ZONOS3-Mini voice cloning run on the PC. Voice cloning requires a compatible NVIDIA GPU and a driver that supports the CUDA 13.5 runtime. It was tested on a GeForce RTX 4060.

Use your own voice or a voice whose owner has authorized its registration, synthesis, and use. Check the translated text before relying on it for important communication.

### License

Peramo is released under the [MIT License](LICENSE). Models and bundled components have their own licenses. See [Third-party notices](THIRD_PARTY_NOTICES.md).

Built with PLaMo
