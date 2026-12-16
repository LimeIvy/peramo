# Peramo

[![公式サイト](https://img.shields.io/badge/Website-peramo.app-147D65?style=flat-square)](https://peramo.app/jp) [![BOOTHでダウンロード](https://img.shields.io/badge/Download-BOOTH-C53640?style=flat-square)](https://yuthirime.booth.pm/items/9401791) [![最新版](https://img.shields.io/github/v/release/LimeIvy/peramo?label=Release&style=flat-square)](https://github.com/LimeIvy/peramo/releases/latest)

[English](../../README.md) · **日本語** · [简体中文](README.zh.md) · [한국어](README.ko.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [Русский](README.ru.md)

[![Peramo。クリックで紹介動画を再生](../media/peramo-banner.png)](https://www.youtube.com/watch?v=FC0Vr51Z3cQ)

Peramo（ペラモ）は、Windows 11向けのリアルタイム音声翻訳・語学練習アプリです。マイクから入力した音声を文字起こしし、指定した言語に翻訳して読み上げます。会話中に保存した発話は、通話後の単語や発音の練習に使えます。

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

Peramo本体のソースコードは [MITライセンス](../../LICENSE) で公開しています。同梱コンポーネントや利用するモデルには、それぞれのライセンスが適用されます。 [第三者ライセンス](../../THIRD_PARTY_NOTICES.md)

Built with PLaMo


[不具合・機能提案](https://github.com/LimeIvy/peramo/issues)
