# 第三者ライセンス

PeramoのWindows配布物に含まれる第三者コンポーネントと、アプリが利用するモデルの配布元をまとめています。各コンポーネントには、ここで案内するそれぞれのライセンスが適用されます。

## Windows配布物に含まれるコンポーネント

| 対象 | ライセンス・著作権表示 |
| --- | --- |
| llama.cppと同梱ライブラリ | llama.cpp本体はMITです。cpp-httplib、nlohmann/json、miniaudioなどの通知も収録しています。 [ライセンス文書](client/scripts/third-party/llama-cpp.txt) |
| OpenSSL 4.1.1 | 翻訳サーバーが読み込む2本のDLLです。Apache License 2.0が適用され、本文はインストール先の `licenses/translation/openssl.txt` に収録しています。 [Windows用バイナリ](https://github.com/openssl/installer/releases/tag/publish/4.1.1-2) · [ソースコード](https://github.com/openssl/openssl/releases/tag/openssl-4.1.1) |
| ZONOS3-MiniのサーバーとGGML | 本体はMITです。音声処理やテキスト処理に組み込まれた依存の条件を個別に収録しています。LMDBはOpenLDAP Public License 2.8、pocketfftはBSD 3-Clauseです。 [ライセンス文書](client/scripts/third-party/zonos3.txt) |
| ZONOS3-MiniのLACIデータ | 読み上げ位置の追跡に使う9言語分のデータを同梱しています。Apache 2.0の下で、配布元の `index.json` に従ってファイル名を言語コードに変更しています。 [データ配布元](https://huggingface.co/Zyphra/ZONOS3-Mini/tree/2921b8821772b0bd10a04456863d21abf9d2f283/web/laci) |
| Tauri・Rustの依存ライブラリ | TauriはApache 2.0またはMITです。`whisper-rs` と `whisper-rs-sys` はUnlicenseで、内蔵のwhisper.cppにはMITが適用されます。MPL 2.0の `option-ext` などは、該当するバージョンのソース入手先を生成文書に記載しています。 [Tauri](https://github.com/tauri-apps/tauri#license) · [whisper.cpp](https://github.com/ggml-org/whisper.cpp/blob/master/LICENSE) · [Rustの依存関係](client/src-tauri/Cargo.lock) |
| Silero VAD v6.2.0 | 会話画面の発話検出に使うMITライセンスのモデルです。 [モデル配布元](https://huggingface.co/ggml-org/whisper-vad/tree/9ffd54a1e1ee413ddf265af9913beaf518d1639b) · [ライセンス文書](client/src-tauri/resources/silero/LICENSE.txt) |
| React・HeroUIなどのフロントエンドライブラリ | ReactはMIT、HeroUI 3.2.7はApache 2.0です。ライセンス収集スクリプトが依存パッケージごとの名称、バージョン、文書、入手先をまとめます。 [React](https://github.com/react/react/blob/main/LICENSE) · [HeroUI](https://github.com/heroui-inc/heroui/blob/v3.2.7/LICENSE) · [npmの依存関係](client/package-lock.json) |
| フォント・アイコン・国旗 | Noto Sans CJK JPはSIL Open Font License 1.1です。Font Awesome FreeのアイコンはCC BY 4.0、Flagpediaの国旗画像はパブリックドメインです。 [ライセンス文書と出典](client/scripts/third-party/assets.txt) |
| NSIS・TauriのNSISプラグイン・WebView2 SDKのローダー | NSIS本体にはzlib/libpng、プラグインやローダーには各コンポーネントのライセンスが適用されます。WebView2ランタイムは必要に応じてMicrosoftから取得します。 [ライセンス文書](client/scripts/third-party/installer.txt) · [WebView2の配布仕様](https://learn.microsoft.com/ja-jp/microsoft-edge/webview2/concepts/distribution) |
| NVIDIA CUDAランタイム・cuBLAS・cuBLAS Lt | Windows版のWhisperにはCUDAランタイムを静的リンクします。cuBLASとcuBLAS Ltは、ZONOS3ランタイムのDLLをWhisperでも利用します。アプリとZONOS3ランタイムには、それぞれビルド時に使用したCUDA ToolkitのEULAを同梱します。 [NVIDIAの配布条件と再配布対象一覧](https://docs.nvidia.com/cuda/archive/13.5.0/eula/index.html#attachment-a) |
| FFmpeg 9.1 | ZONOS3の音声入力に使用する独立した実行ファイルです。同梱ビルドにはGNU LGPL v3以降が適用されます。対応ソース、ビルド手順、著作権表示は[下記](#ffmpegの対応ソース)を参照してください。 [FFmpegの配布条件](https://ffmpeg.org/legal.html) |

配布版のインストール先にある `licenses/` で、著作権表示やライセンス本文、パッケージのソース入手先を確認できます。開発環境では、依存関係を用意したうえで `client/` から `npm run prepare:licenses` を実行すると、配布用文書が `client/public/third-party-licenses/` に生成されます。 [収集スクリプト](client/scripts/prepare-third-party-licenses.mjs)

### ZONOS3ランタイムの別配布

ZONOS3-Miniの実行ファイル、GGMLとNVIDIAの再配布対象DLL、FFmpegは、Peramoのローカル読み上げ用コンポーネントとしてGitHub Releasesから提供します。NVIDIAのライブラリはCUDA Toolkit EULAに従います。ランタイムZIPの `THIRD_PARTY_NOTICES.txt` に各コンポーネントの通知とライセンス本文があり、新規にランタイムを導入するとアプリデータ内の `runtimes/zonos3/windows-x64-cuda/` にも保存されます。 [ランタイムの配布先](https://github.com/LimeIvy/peramo/releases/tag/zonos3-runtime-v1) · [NVIDIAの配布条件](https://docs.nvidia.com/cuda/archive/13.5.0/eula/index.html#distribution-requirements)

### FFmpegの対応ソース

ランタイムZIPの `sources/` に、実行ファイルに対応する `ffmpeg-9.1.tar.xz`、`build-ffmpeg-windows.sh`、実行ファイルの `ffmpeg.sha256` が入っています。FFmpegのライセンス本文とビルド時の情報は同じZIPの `THIRD_PARTY_NOTICES.txt` にあります。

- [FFmpeg 9.1の公式ソースアーカイブ](https://ffmpeg.org/releases/ffmpeg-9.1.tar.xz)
- [同梱版のビルド手順](client/scripts/build-ffmpeg-windows.sh)
- [対応する実行ファイルとソースのハッシュを確認するスクリプト](client/scripts/verify-windows-runtime.ps1)

## アプリが取得するモデルと接続先

| モデル・サービス | ライセンス・条件 |
| --- | --- |
| PLaMo 3 Translate 0.8B GGUF | PFNが配布するPLaMoコミュニティライセンスが適用されます。アプリはモデルとテンプレートを公式のHugging Faceリポジトリから直接取得します。 [モデル配布元](https://huggingface.co/pfnet/plamo-3-translate-0.8b-GGUF) · [契約全文](https://huggingface.co/pfnet/plamo-3-translate-0.8b-GGUF/raw/main/LICENSE/ja) |
| Whisperモデル | モデルの重みはMITです。アプリはwhisper.cpp向けの変換済みモデルをHugging Faceから取得します。 [OpenAI Whisper](https://github.com/openai/whisper#license) · [モデル配布元](https://huggingface.co/ggerganov/whisper.cpp) |
| ZONOS3-Miniのモデル | モデルはApache 2.0です。アプリはZyphraのHugging Faceリポジトリからモデルを取得します。 [モデル配布元](https://huggingface.co/Zyphra/ZONOS3-Mini) |
| CosyVoice 3 | 対応するTTSサーバーに接続して利用します。接続先の利用条件と、サーバーで使うモデルのライセンスが適用されます。 [CosyVoiceの配布元](https://github.com/QwenAudio/CosyVoice) |

### PLaMoを利用・配布する場合

2026年11月17日改定のPLaMoコミュニティライセンスでは、第3条で商業目的の利用条件として、事前登録と直近事業年度の収入・売上に関する10億円の基準を定めています。第4条は第三者への提供時の契約文の提供や `Built with PLaMo` の表示などを定め、ソースコードを公開している製品を「エンドユーザー限定提供」の対象外としています。 [PFNの契約全文](https://huggingface.co/pfnet/plamo-3-translate-0.8b-GGUF/raw/main/LICENSE/ja)

Peramoのような公式配布元からの自動ダウンロードや、有償の開発・サポートを伴う運用にどの条項が適用されるかは、利用・配布の前にPFNに確認してください。 [PFNの問い合わせ窓口](https://translate.preferredai.jp/llm/contact/)
