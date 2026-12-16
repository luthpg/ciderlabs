# Context Selection Workflow（オンデマンド読み込み指針）

トークン消費を抑えつつ仕様逸脱を防ぐため、タスク着手時は必ず以下の 2 段階ロード原則に従って最小限のドキュメントのみを読み込む。

## 2 段階ロード原則

- **Tier 1（`.ai/` 必読 2–4 ファイル）**: 該当タスク種別の行に列挙された `.ai/` ファイルのみを読む（編集対象ファイルおよび `AGENTS.md` 指定の必須ワークフローを除く）。`.ai/` 配下を全件一括読み込みしてはならない。
- **Tier 2（`.docs/`・`README.md` 部分参照のみ）**: 人間向けドキュメントは**全文読み込み禁止**。必要な見出し・行範囲だけをピンポイントで読む。
- **応答冒頭の宣言**: 読み込み後、ユーザー応答の冒頭で以下を必ず宣言する。
  - `**【タスク種別】〇〇（参照: .ai/...）**`

## タスク種別マトリクス

| タスク種別                                 | 主な対象パス                                                                                                                                                                        | Tier 1（`.ai/` 必読）                                                                                                  | Tier 2（必要セクションのみ部分参照）      |
| :----------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :---------------------------------------- |
| UI・デザイン・レスポンシブ・テーマ・PWA    | `src/pages/`, `src/components/`, `src/layouts/`, `src/styles/`, `src/scripts/`, `public/`                                                                                           | `.ai/patterns.md`, `.ai/invariants.md`, `.ai/pitfalls/astro-ui-and-pwa.md`                                             | `.docs/design.md`（該当セクションのみ）   |
| microCMS スキーマ・型・コンテンツ取得      | `microcms/`, `microcms-typegen.config.ts`, `src/microcms-types.ts`, `src/lib/schema.server.ts`, `src/lib/cms.server.ts`                                                             | `.ai/domain.md`, `.ai/invariants.md`, `.ai/pitfalls/cms-and-content-pipeline.md`                                       | `README.md`（環境変数・スキーマ節）       |
| 記事同期・Markdown 変換・リアクション・OGP | `scripts/prepare.ts`, `scripts/source-index.ts`, `scripts/articles.ts`, `scripts/reactions.ts`, `src/lib/articles.server.ts`, `src/lib/markdown.server.ts`, `src/lib/og.server.tsx` | `.ai/architecture.md`, `.ai/invariants.md`, `.ai/pitfalls/cms-and-content-pipeline.md`                                 | `README.md`（環境変数節）                 |
| 検索・タグ・関連コンテンツロジック         | `src/lib/content.ts`, `src/pages/search.json.ts`, `src/components/Search.tsx`, `src/components/ArticleList.tsx`, `src/components/LibraryList.tsx`                                   | `.ai/domain.md`, `.ai/patterns.md`, `.ai/pitfalls/astro-ui-and-pwa.md`                                                 | `.docs/design.md`（検索・記事一覧節）     |
| CI / デプロイ・ホスティング・ツール設定    | `.github/workflows/`, `wrangler.jsonc`, `astro.config.mjs`, `package.json`, `biome.json`, `tsconfig.json`                                                                           | `.ai/architecture.md`, `.ai/testing.md`, `.ai/pitfalls/workflow-ci.md`, `.ai/pitfalls/config-and-docs.md`              | `README.md`（GitHub Actions・コマンド節） |
| コードレビュー対応・リファクタリング       | 変更対象全般                                                                                                                                                                        | `.ai/invariants.md`, `.ai/pitfalls/review-and-guardrails.md`, 該当ドメインの `.ai/pitfalls/`                           | 変更対象の正規仕様のみ                    |
| ナレッジ・ドキュメント整備                 | `AGENTS.md`, `.ai/`, `.agents/skills/`, `scripts/knowledge/`                                                                                                                        | `.ai/README.md`, `.ai/workflows/doc-sync.md`, `.ai/workflows/knowledge-feedback.md`, `.ai/pitfalls/config-and-docs.md` | なし                                      |
| Git / PR 作業                              | ブランチ・コミット・PR                                                                                                                                                              | `.agents/skills/pr-and-git-workflow/SKILL.md`, `.ai/pitfalls/environment-shell.md`                                     | なし                                      |

## 判断に迷う場合

複数領域に跨る変更では、まず `.ai/architecture.md` と `.ai/pitfalls.md`（索引）だけを読み、必要な Pitfalls ファイル 1–2 件を追加で選択する。
