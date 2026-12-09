# Peramo

Peramoは、マイクで話した内容を文字起こしし、指定した言語に翻訳するWindows向けデスクトップアプリです。翻訳結果を読み上げることもできます。無料での配布を予定しています。

[Windows版の配布ページ](https://github.com/LimeIvy/voice-translater/releases) · [第三者ライセンス](THIRD_PARTY_NOTICES.md) · [不具合・機能提案](https://github.com/LimeIvy/voice-translater/issues)

## Windowsで使う

1. [Releases](https://github.com/LimeIvy/voice-translater/releases) にWindows x64向けの `*_x64-setup.exe` が公開されている場合は、ダウンロードして実行します。
2. 最初のセットアップで、案内に沿ってモデルをダウンロードします。初回ダウンロードにはネット接続とモデルを保存するための空き容量が必要です。
3. **設定 → デバイス**で使うマイクを選び、**会話**で話す言語と翻訳先の言語を選びます。

文字起こしにはWhisper、翻訳にはPLaMo 3 Translateを使います。この2つの処理はPC上で実行されます。読み上げ方式は**設定 → 読み上げ**で選べます。

| 読み上げ方式 | 処理する場所と利用条件 |
| --- | --- |
| ZONOS3-Mini | PC上で処理します。対応するNVIDIA GPUとドライバーが必要です。自分の声で読み上げる場合は、**声を生成**から音声プロファイルを登録します。 |
| CosyVoice 3 | 読み上げ対象のテキストを設定されたTTSサーバーに送ります。利用するには、接続先で対応するAPIが稼働している必要があります。 |

インストール済みのバージョンや関連文書は、**設定 → 全般 → アプリ情報**で確認できます。配布先が設定されたビルドでは、**設定 → 全般 → アプリの更新**から更新を確認できます。

### Windowsランタイム

Windows版はMicrosoft Edge WebView2を使います。インストーラーは、必要に応じてWebView2のセットアップをMicrosoftから取得します。翻訳などのネイティブ処理にはVisual C++ランタイムが必要です。現在の翻訳用 `llama-server` はOpenSSL 4のDLLにも依存しており、DLLの準備が必要な環境があります。 [WebView2の配布仕様](https://learn.microsoft.com/ja-jp/microsoft-edge/webview2/concepts/distribution) · [Visual C++再頒布可能パッケージ](https://learn.microsoft.com/ja-jp/cpp/windows/latest-supported-vc-redist)

## 開発する

デスクトップ版は `client/` にあり、Tauri、React、TypeScript、Rustで構成しています。Windowsでの開発にはNode.js 24以降を推奨します。ビルドにはRustのWindows MSVCツールチェーン、Visual Studio C++ビルドツール、CMake、LLVMの `libclang`、WebView2を用意してください。Rustの最低バージョンは [Cargo.toml](client/src-tauri/Cargo.toml) で確認できます。 [Tauriの開発環境](https://v2.tauri.app/start/prerequisites/)

リポジトリのルートから次を実行します。

```powershell
cd client
npm ci
npm run tauri -- dev
```

UIだけを確認する場合は `client/` で `npm run dev` を実行します。コンポーネントを確認するには `npm run storybook` を使います。CosyVoiceの開発時の既定接続先は `http://127.0.0.1:8000` です。接続先はクライアントの `VITE_TTS_API_URL` で変更できます。 [読み上げAPIの実装](server/app/api/tts.py)

### Windows用インストーラーを作る

ZONOS3のWindows x64版ランタイムを準備します。準備スクリプトには、ビルド済みランタイムを `servers/ggml/dist/zonos3-windows-x64-cuda/` に配置したZONOS3リポジトリと、CUDA Toolkit 13.5、MSYS2のBash・GNU Make・diffutils、Visual Studioのx64 C++ビルドツールを用意します。以下の `C:\path\to\ZONOS3-Mini` は、手元の配置先に置き換えてください。 [ランタイム準備スクリプト](client/scripts/prepare-windows-runtime.ps1)

```powershell
# client/ で実行
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/prepare-windows-runtime.ps1 -ZonosRepository 'C:\path\to\ZONOS3-Mini'
npm run bundle:windows
```

準備スクリプトはFFmpegの実行ファイルと対応ソースを揃えます。バンドル時にはそれぞれのハッシュを検証し、第三者ライセンス文書を生成して同梱します。インストーラーは `client/src-tauri/target/release/bundle/nsis/` に生成されます。 [Windows配布設定](client/src-tauri/tauri.zonos-bundled.conf.json)

## ライセンス

Peramo本体のソースコードは [MITライセンス](LICENSE) で公開しています。同梱コンポーネントや利用するモデルには、それぞれのライセンスが適用されます。 [第三者ライセンス](THIRD_PARTY_NOTICES.md)

Built with PLaMo
