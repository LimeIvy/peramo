# Peramo

[![Peramo demo video](docs/media/peramo-demo.jpg)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

[Watch on YouTube](https://www.youtube.com/watch?v=FC0Vr51Z3cQ) · [Download demo MP4](docs/media/peramo-demo.mp4)

**[Download on BOOTH](https://yuthirime.booth.pm/items/9401791)** · **[Official website](https://peramo.app/en)** · [GitHub Releases](https://github.com/LimeIvy/peramo/releases)

[English](#english) · [日本語](#日本語) · [简体中文](#简体中文) · [한국어](#한국어) · [Deutsch](#deutsch) · [Español](#español) · [Français](#français) · [Italiano](#italiano) · [Русский](#русский)

## English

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

[English website](https://peramo.app/en) · [MIT License](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## 日本語

Peramo（ペラモ）は、Windows 11向けのリアルタイム音声翻訳・語学練習アプリです。マイクから入力した音声を文字起こしし、指定した言語に翻訳して読み上げます。会話中に保存した発話は、通話後の単語や発音の練習に使えます。

[BOOTHでダウンロード](https://yuthirime.booth.pm/items/9401791) · [日本語の公式サイト](https://peramo.app/jp) · [不具合・機能提案](https://github.com/LimeIvy/peramo/issues)

### 主な機能

| 機能 | 処理・操作 |
| --- | --- |
| 会話 | 文字起こしと翻訳結果を表示し、訳文を読み上げます。訳文の一部の単語を隠し、クリックして答えを確認できます。 |
| 学習 | 保存した発話を選び、お手本の音声を聞く、自分の発音を録音する、録音を再生する、という流れで練習できます。文章のお気に入り登録にも対応しています。 |
| 声を生成 | 録音した音声をプロファイルとして登録します。音声合成時にこのプロファイルを参照し、登録した声に似た音声で訳文を読み上げます。 |
| 設定 | マイクと読み上げの出力先を選択できます。通話に翻訳音声を送る場合は、VB-CABLEなどの仮想オーディオ機器を使い、Peramoの出力を通話アプリのマイク入力に接続します。 |

### 動作環境とセットアップ

- **対象OS** Windows 11（64ビット）
- **初回セットアップ** モデルのダウンロードにインターネット接続と約2.8 GBの空き容量が必要です。
- **ローカル音声クローン** 対応するNVIDIA GPUと、CUDA 13.5ランタイムに対応したドライバーが必要です。GeForce RTX 4060で動作を確認しています。

1. [BOOTH](https://yuthirime.booth.pm/items/9401791) または [GitHub Releases](https://github.com/LimeIvy/peramo/releases) からWindows版をダウンロードします。
2. ZIPでダウンロードした場合は展開してから、中にあるインストーラーを実行します。
3. Peramo を起動し、案内に沿ってモデルをダウンロードします。初回ダウンロードにはネット接続と空き容量が必要です。
4. **設定 → デバイス**で使うマイクを選び、**会話**で話す言語と翻訳先の言語を選びます。

### 使用モデルと処理先

文字起こしにはWhisper（Small、Medium、Large v3 Turboから選択）、翻訳にはPLaMo 3 Translate 0.8Bを使用します。文字起こしと翻訳はPC上で実行されます。読み上げ方式は**設定 → 読み上げ**で選べます。

| 読み上げ方式 | 処理する場所と利用条件 |
| --- | --- |
| ZONOS3-Mini | PC上で処理します。対応するNVIDIA GPUとドライバーが必要です。自分の声で読み上げる場合は、**声を生成**から音声プロファイルを登録します。 |

アプリのバージョンや更新情報は、**設定 → 全般**で確認できます。

### PLaMo翻訳のGPU対応

Windows x64では、PLaMoの翻訳にVulkan対応GPUを優先して使います。Vulkan 1.2以上に対応した環境が必要です。

| メーカー | Vulkan対応GPUの例 |
| --- | --- |
| NVIDIA | GeForce RTX 20・30・40・50シリーズ、GeForce GTX 16シリーズ。 [NVIDIAの対応表](https://developer.nvidia.com/vulkan-driver) |
| AMD | Radeon RX 5000・6000・7000・9000シリーズ。 [Khronosの適合製品一覧](https://www.khronos.org/conformance/adopters/conformant-products/vulkan) |
| Intel | Arc A・Bシリーズ、Iris Xe、一部のUHD Graphics。 [Intelの対応表](https://www.intel.com/content/www/us/en/support/articles/000005524/processors.html) |

表はVulkan対応の公表情報に基づく候補です。PeramoではGeForce RTX 4060でのGPU起動を確認しています。実際の起動可否はGPUの型番、ドライバー、利用可能なGPUメモリに依存します。

次の場合は自動でCPUに切り替えて翻訳します。

- Vulkanを利用できない場合。
- 初回にGPUの動作に必要なファイルを準備できない場合。
- GPUで翻訳を起動できない、または20秒以内に準備が終わらない場合。

### トラブルシューティング

- **無音時に翻訳が始まる場合**は、**設定 → デバイス**で音声検出の閾値を少し上げます。小さな声が拾われにくい場合は、少し下げます。
- **合成音声が元の声に似ない場合**は、普段の会話に近い声と抑揚で例文を読み、プロファイルを作成し直します。再現度は録音環境や読み上げる文章によって変わります。

### 利用上の注意とライセンス

音声クローンには、自分の声か、登録・合成・利用について本人の許可を得た声を使用してください。なりすましや第三者の権利を侵害する用途は禁止です。重要な内容を伝える前に、文字起こしと訳文を確認してください。

Peramo本体のソースコードは [MITライセンス](LICENSE) で公開しています。同梱コンポーネントや利用するモデルには、それぞれのライセンスが適用されます。 [第三者ライセンス](THIRD_PARTY_NOTICES.md)

Built with PLaMo

## 简体中文

Peramo 是一款免费的 Windows 11 语音翻译和语言学习应用。它实时翻译你说的话，并可用与你相似的合成声音朗读。通话后，还可以用刚刚说过的句子练习发音。

[中文官网](https://peramo.app/zh)

## 한국어

Peramo는 해외 친구와 대화할 수 있는 Windows 11용 무료 음성 번역·언어 학습 앱입니다. 말한 내용을 실시간으로 번역하고 나와 비슷한 목소리로 읽어 줍니다. 통화가 끝나면 실제로 쓴 표현으로 발음을 연습할 수 있습니다.

[한국어 공식 사이트](https://peramo.app/ko)

## Deutsch

Peramo ist eine kostenlose App für Windows 11. Sie übersetzt, was du im Gespräch sagst, und liest die Übersetzung auf Wunsch mit einer Stimme vor, die wie deine klingt. Danach kannst du die Sätze aus dem Gespräch üben.

[Offizielle Website auf Deutsch](https://peramo.app/de)

## Español

Peramo es una aplicación gratuita para Windows 11. Traduce en tiempo real lo que dices y puede leerlo con una voz parecida a la tuya. Después de la llamada, puedes practicar la pronunciación con las frases que usaste.

[Sitio oficial en español](https://peramo.app/es)

## Français

Peramo est une application gratuite pour Windows 11. Elle traduit vos paroles en temps réel et peut les lire avec une voix proche de la vôtre. Après l’appel, vous pouvez travailler la prononciation avec les phrases que vous avez utilisées.

[Site officiel en français](https://peramo.app/fr)

## Italiano

Peramo è un’app gratuita per Windows 11. Traduce in tempo reale quello che dici e può leggerlo con una voce simile alla tua. Dopo la chiamata puoi esercitarti con la pronuncia delle frasi che hai usato.

[Sito ufficiale in italiano](https://peramo.app/it)

## Русский

Peramo — бесплатное приложение для Windows 11. Оно переводит речь в реальном времени и может озвучивать перевод голосом, похожим на ваш. После звонка можно тренировать произношение на фразах из разговора.

[Официальный сайт на русском](https://peramo.app/ru)
