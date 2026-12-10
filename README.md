# Peramo

Peramoは、マイクで話した内容を文字起こしし、指定した言語に翻訳するWindows向けデスクトップアプリです。翻訳結果を読み上げることもできます。無料での配布を予定しています。

[Windows版の配布ページ](https://github.com/LimeIvy/peramo/releases) · [第三者ライセンス](THIRD_PARTY_NOTICES.md) · [不具合・機能提案](https://github.com/LimeIvy/peramo/issues)

## Windowsで使う

1. [Releases](https://github.com/LimeIvy/peramo/releases) にWindows x64向けの `*_x64-setup.exe` が公開されている場合は、ダウンロードして実行します。
2. 最初のセットアップで、案内に沿ってモデルをダウンロードします。初回ダウンロードにはネット接続とモデルを保存するための空き容量が必要です。
3. **設定 → デバイス**で使うマイクを選び、**会話**で話す言語と翻訳先の言語を選びます。

文字起こしにはWhisper、翻訳にはPLaMo 3 Translateを使います。この2つの処理はPC上で実行されます。読み上げ方式は**設定 → 読み上げ**で選べます。

Windows x64では、PLaMoの翻訳にVulkan対応GPUを優先して使います。初回起動時にllama.cpp公式リリースからGPU用のDLLを含むZIP（約38 MB）を取得・検証し、以降は保存したDLLを使います。ダウンロードまたはGPUの起動に失敗した場合はCPUに切り替わります。CPUに固定するには、起動前に環境変数 `PERAMO_PLAMO_DEVICE=cpu` を設定してください。 [llama.cppの配布元](https://github.com/ggml-org/llama.cpp/releases/tag/b12180)

| 読み上げ方式 | 処理する場所と利用条件 |
| --- | --- |
| ZONOS3-Mini | PC上で処理します。対応するNVIDIA GPUとドライバーが必要です。初回はGitHub Releasesからランタイムを、Hugging Faceからモデルを取得します。自分の声で読み上げる場合は、**声を生成**から音声プロファイルを登録します。 |
| CosyVoice 3 | 読み上げ対象のテキストを設定されたTTSサーバーに送ります。利用するには、接続先で対応するAPIが稼働している必要があります。 |

インストール済みのバージョンや関連文書は、**設定 → 全般 → アプリ情報**で確認できます。配布先が設定されたビルドでは、**設定 → 全般 → アプリの更新**から更新を確認できます。

### Windowsランタイム

Windows版はMicrosoft Edge WebView2とVisual C++ x64ランタイムを使います。セットアップ時に不足しているランタイムをMicrosoftから取得します。Visual C++の導入が必要な場合は、Windowsの管理者確認を承認してください。翻訳用のOpenSSL 4のDLLはインストーラーに含まれます。 [WebView2の配布仕様](https://learn.microsoft.com/ja-jp/microsoft-edge/webview2/concepts/distribution) · [Visual C++再頒布可能パッケージ](https://learn.microsoft.com/ja-jp/cpp/windows/latest-supported-vc-redist)

## 開発する

デスクトップ版は `client/` にあり、Tauri、React、TypeScript、Rustで構成しています。Windowsでの開発にはNode.js 24以降を推奨します。ビルドにはRustのWindows MSVCツールチェーン、Visual Studio C++ビルドツール、CMake、LLVMの `libclang`、WebView2を用意してください。Rustの最低バージョンは [Cargo.toml](client/src-tauri/Cargo.toml) で確認できます。 [Tauriの開発環境](https://v2.tauri.app/start/prerequisites/)

リポジトリのルートから次を実行します。

```powershell
cd client
npm ci
npm run tauri -- dev
```

UIだけを確認する場合は `client/` で `npm run dev` を実行します。コンポーネントを確認するには `npm run storybook` を使います。CosyVoiceの開発時の既定接続先は `http://127.0.0.1:8000` です。接続先はクライアントの `VITE_TTS_API_URL` で変更できます。 [読み上げAPIの実装](server/app/api/tts.py)

### WindowsでWhisperをCUDAで動かす

Windows版の開発起動とインストーラービルドには、CUDA Toolkit 13を用意してください。`CUDA_PATH` はインストール先を指す必要があります。`client/` から通常どおり起動するとWhisperのCUDA対応が有効になります。

```powershell
npm run tauri -- dev
```

実行時は対応するNVIDIA GPUを優先します。Peramoが取得済みのZONOS3ランタイムか、`CUDA_PATH` が指すCUDA ToolkitからcuBLASを読み込みます。ランタイムが利用できない場合や、WhisperがGPUでの読み込み・認識エラーを返した場合はCPUを使います。CPUを指定して起動するには、起動前に `$env:PERAMO_WHISPER_DEVICE = "cpu"` を設定します。

### Windows用インストーラーを作る

```powershell
# client/ で実行
npm run bundle:windows
```

OpenSSLのファイルが未準備の場合は、ビルド環境の7-Zipを使って公式MSIからDLLとライセンスを取り出します。インストーラーは `client/src-tauri/target/release/bundle/nsis/` に生成されます。 [Windows配布設定](client/src-tauri/tauri.zonos-bundled.conf.json)

### ZONOS3ランタイムをGitHub Releasesに置く

Windows x64 CUDA版の配布用ファイルを作ります。既に `client/src-tauri/runtimes/zonos3/` にZIPとライセンス、ソースが揃っている場合は、最後のコマンドだけ実行します。新しく準備する場合は、ビルド済みランタイムを `servers/ggml/dist/zonos3-windows-x64-cuda/` に配置したZONOS3リポジトリ、CUDA Toolkit 13.5、MSYS2のBash・GNU Make・diffutils、Visual Studioのx64 C++ビルドツールを用意します。

```powershell
# client/ で実行
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/prepare-windows-runtime.ps1 -ZonosRepository 'C:\path\to\ZONOS3-Mini'
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/package-zonos-release.ps1
```

`client/src-tauri/target/release/bundle/zonos3-runtime-v1/zonos3-windows-x64-cuda.zip` を、`LimeIvy/peramo` のタグ **`zonos3-runtime-v1`** の公開Releaseに添付します。Pre-releaseとして公開しても取得できます。Release本文にはPeramoのローカル読み上げ用ランタイムであることと、ZIP内の `THIRD_PARTY_NOTICES.txt` と `sources/` の場所を記載します。 [再配布条件と対応ソース](THIRD_PARTY_NOTICES.md#zonos3ランタイムの別配布)

## ライセンス

Peramo本体のソースコードは [MITライセンス](LICENSE) で公開しています。同梱コンポーネントや利用するモデルには、それぞれのライセンスが適用されます。 [第三者ライセンス](THIRD_PARTY_NOTICES.md)

Built with PLaMo
