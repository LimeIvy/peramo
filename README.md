# Peramo

Peramoは、マイクで話した内容を文字起こしし、指定した言語に翻訳するWindows向けデスクトップアプリです。翻訳結果を読み上げることもできます。Windows版は無料でダウンロードできます。

[Windows版の配布ページ](https://github.com/LimeIvy/peramo/releases) · [第三者ライセンス](THIRD_PARTY_NOTICES.md) · [不具合・機能提案](https://github.com/LimeIvy/peramo/issues)

## Windowsで使う

1. [GitHub Releases](https://github.com/LimeIvy/peramo/releases) で、Windows 版のリリースを開きます。
2. **Assets** から `Peramo-<バージョン>-Windows-x64.zip` をダウンロードして展開し、中にある `Peramo_*_x64-setup.exe` を実行します。
3. Peramo を起動し、案内に沿ってモデルをダウンロードします。初回ダウンロードにはネット接続と空き容量が必要です。
4. **設定 → デバイス**で使うマイクを選び、**会話**で話す言語と翻訳先の言語を選びます。

文字起こしにはWhisper、翻訳にはPLaMo 3 Translateを使います。この2つの処理はPC上で実行されます。読み上げ方式は**設定 → 読み上げ**で選べます。

| 読み上げ方式 | 処理する場所と利用条件 |
| --- | --- |
| ZONOS3-Mini | PC上で処理します。対応するNVIDIA GPUとドライバーが必要です。自分の声で読み上げる場合は、**声を生成**から音声プロファイルを登録します。 |
| CosyVoice 3 | 読み上げ対象のテキストを設定されたTTSサーバーに送ります。利用するには、接続先で対応するAPIが稼働している必要があります。 |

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

## ライセンス

Peramo本体のソースコードは [MITライセンス](LICENSE) で公開しています。同梱コンポーネントや利用するモデルには、それぞれのライセンスが適用されます。 [第三者ライセンス](THIRD_PARTY_NOTICES.md)

Built with PLaMo
