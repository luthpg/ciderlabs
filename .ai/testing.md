# Testing & Verification Strategy

現時点の `ciderlabs` には Unit テストランナー（Vitest 等）および E2E ランナー（Playwright 等）は未導入。品質保証は静的型検証・Biome チェック・CMS 型差分検証・静的ビルド検証・ナレッジ機械検証および目視確認で構成される。

## 検証コマンド一覧

| コマンド                           | 検証内容                                                                    | 外部環境変数                 | 実行タイミング                           |
| :--------------------------------- | :-------------------------------------------------------------------------- | :--------------------------- | :--------------------------------------- |
| `pnpm run typecheck`               | TypeScript 7（`tsc --noEmit`、`tsconfig.json` ベースの型チェック）          | 不要                         | 全 TS/Astro 変更時（必須）               |
| `pnpm exec biome check <対象パス>` | Biome リント・フォーマット検証（読み取り専用）                              | 不要                         | 変更した全ファイル（必須）               |
| `pnpm run check`                   | Biome 自動整形・修正（リポジトリ全体）                                      | 不要                         | 整形適用時（無関係ファイルの差分に注意） |
| `pnpm run check:knowledge`         | `AGENTS.md` / `.ai/` / `.agents/skills/` の参照実在チェック                 | 不要                         | コミット前（必須）・CI                   |
| `pnpm run check:doc-sync`          | 変更差分に対するドキュメント同期チェック（CI は `--ci`）                    | 不要                         | コミット前（必須）・CI                   |
| `pnpm run check:cms`               | `microcms-typegen check` による実 CMS と `src/microcms-types.ts` の差分検証 | 要 microCMS                  | CMS 関連変更時・CI                       |
| `pnpm run content:sync`            | 外部記事リポジトリ変換・アセットハッシュ化・リアクション取得                | 要 `CONTENT_DIR`             | 記事同期スクリプト変更時                 |
| `pnpm run translate -- --dry-run`  | microCMS コンテンツの英語翻訳対象（差分・ロック状態）のドライラン検証       | 要 microCMS（読取）          | 翻訳スクリプト・CMS スキーマ変更時       |
| `pnpm run build`                   | `typecheck` → `content:sync` → `astro build`（OGP 生成含む）                | 要 microCMS + 記事リポジトリ | リリース前・CI                           |

## 変更種別ごとの必須ゲート

- **ドキュメント・ナレッジ基盤のみの変更**: `pnpm run check:knowledge` + `pnpm run check:doc-sync -- --ci` + 変更ファイルの `pnpm exec biome check --no-errors-on-unmatched <対象パス>`。
- **TypeScript / Astro / CSS / スクリプトの変更**: 上記に加えて `pnpm run typecheck`。外部環境変数が揃うローカルまたは PR CI で `pnpm run build` を確認する。
- **microCMS スキーマ・型・取得処理の変更**: 上記に加えて `pnpm run check:cms`（スキーマ変更時は先に `pnpm run typegen:cms` で型再生成）。

## UI / レイアウト変更時の手動確認観点

`pnpm run dev`（または `pnpm run content:sync` 実行後に `pnpm exec astro dev --background`）および `pnpm run preview` で以下を確認する（詳細は `.docs/design.md` の「10. レビュー時の確認項目」を部分参照）。

1. **ライト / ダーク両テーマ**: 初期表示の FOUC 無し、切替ボタン、`meta[name="theme-color"]` 更新、コントラスト視認性。
2. **レスポンシブと横スクロール**: 320px 幅・200% ズームでページ全体の横スクロールが発生せず、コードブロックと Markdown 表のみ専用領域内で横スクロールすること。
3. **キーボード・アクセシビリティ**: スキップリンク、`Ctrl/Cmd + K` 検索ダイアログ（開閉・↑↓・Enter・Esc・フォーカス復帰）、フィルタの `aria-pressed`、トースト通知（`#copy-status`）。
4. **フォールバック状態**: 検索結果 0 件・取得失敗、フィルタ結果 0 件、リアクション未取得、詳細 Markdown 未設定のプロジェクトで表示が崩れないこと。

## 注意事項

- 既存ファイルには過去の CRLF や Biome 警告が残っている場合があるため、無関係ファイルへ大量差分を出さないよう `pnpm exec biome check <変更ファイル>` で変更範囲のクリーンさを確認する。
- 今後 Unit / E2E テストを導入した場合は、本ファイルおよび `AGENTS.md` / `.github/workflows/ci.yaml` を同時に更新する。
