# 表示言語の切り替え

初期セットアップと設定の全般タブで、同じ `UiLanguageSelect` を使う。日本語を初期値とし、既存の `ui-locale-settings` に保存する。会話の入力言語と翻訳先は変更しない。

- `client/src/common/stores/uiLocaleStore.ts` で言語順と辞書の型を定義し、共通文言は `client/src/common/data/uiMessages.ts`、機能固有の文言は各機能内で管理する。
- 音声登録の録音課題は日本語認識に合わせて維持する。規約、更新のリリースノート、OSやネイティブ処理から届く診断詳細は原文を表示する。
- Storybook の対象は `desktop-setup--installing` と `desktop-settingstabs--default`。初回表示がタイムアウトしたため、開発版と単独の SetupScreen を Playwright で確認した。
- 開発版の `http://127.0.0.1:5198/settings` で9言語の選択とドイツ語での再読み込みを確認。960×690でドイツ語の設定・会話とロシア語の初期セットアップを撮影し、サイドバーの折り返しを修正した。
