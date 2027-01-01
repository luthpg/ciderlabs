# Project Rules & System Instructions

## 0. Core Guardrails（絶対不変原則）

- **`main` 直接コミット・プッシュ禁止**: 必ず最新 `origin/main` からトピックブランチを切り、PR 経由でマージする。
- **提案と合意の分離（先走り実装禁止）**: 調査・相談指示、方針変更（replan）、計画外の設計課題発見時、外部レビュー指摘対応時は、分析と方針案の提示のみで停止し、ユーザーの明示承認後に着手する。
- **検証失敗時のプロダクションコード独断改変禁止**: 型・ビルド・検証エラー時はまず前提や入力・スキーマ側を疑い、プロダクション修正が必要な場合は事象・原因・修正案を報告して合意を得る。
- **フロントエンド生エラー・生ログ露出禁止（CWE-209）**: `error.message` や生例外を UI 通知・ブラウザ `console.*` へ直接出力せず、設計済みの固定メッセージのみ表示する。
- **Single Source of Truth & KISS**: 「念のため二重保存・二重チェック」を禁止し、単一の責任所在に一本化する。
- **`.env` 等の閲覧・編集禁止**: `.env` / `.env.*` / `.dev.vars` / `.local` / ローカル機密設定はツールで閲覧・編集しない。
- **コミット前ゲート**: 変更に応じた検証（`pnpm run typecheck`、変更対象の `pnpm exec biome check`、`pnpm run check:cms` / `pnpm run build`）に加え、`pnpm run check:doc-sync` と `pnpm run check:knowledge` を必ず通過させる。

## 1. Environment & Verification Commands

- **Package Manager**: `pnpm` のみ使用（Node.js `>=22.23.4`）。
- **主要コマンド**:
  - `pnpm run dev`: 記事同期後に開発サーバー起動（バックグラウンド運用は `pnpm exec astro dev --background`、`stop` / `status` / `logs` で管理）
  - `pnpm run typecheck`: TypeScript 型チェック（`tsc --noEmit`）
  - `pnpm run check`: Biome 自動修正・整形（検証のみは `pnpm exec biome check`）
  - `pnpm run content:sync`: 外部記事リポジトリ変換・アセット抽出・Zenn/Qiita リアクション取得
  - `pnpm run translate`: microCMS `libraries` / `projects` の英語自動翻訳（`GEMINI_MODEL` は環境変数のみで指定、`--dry-run` 対応）
  - `pnpm run typegen:cms` / `pnpm run check:cms`: microCMS 型生成 / 型差分検証（要 microCMS 環境変数）
  - `pnpm run build` / `pnpm run preview`: `typecheck` + `content:sync` + 静的サイトビルド / ローカル確認
  - `pnpm run deploy`: Cloudflare Workers Static Assets へデプロイ（`wrangler deploy`）
  - `pnpm run check:knowledge` / `pnpm run check:doc-sync`: ナレッジ参照整合性 / ドキュメント同期検証

## 2. Repository Structure

```text
/
├── .ai/                 # AI向けオンデマンド知識ベース（アーキテクチャ・不変条件・落とし穴）
├── .agents/skills/      # プロジェクト定型作業スキル（Git/PR運用など）
├── .docs/               # 人間向け正規デザイン規約（design.md）
├── .github/workflows/   # CI（ci.yaml）・Cloudflareデプロイ（deploy.yaml）
├── microcms/            # microCMS APIスキーマ定義（projects / libraries）
├── public/              # 静的配信アセット・PWA（sw.js, manifest.webmanifest, _headers）
├── scripts/             # 記事同期・リアクション取得・PWAアイコン生成・ナレッジ検証（knowledge/）
└── src/                 # Astro 7 + React 19 + Tailwind v4（components/config/layouts/lib/pages/scripts/styles）
```

## 3. Context Selection & Skills（オンデマンド読み込み）

- **タスク着手時**: 必ず [`.ai/workflows/context-selection.md`](./.ai/workflows/context-selection.md) で該当タスク種別の最小限の `.ai/` ファイルのみを参照し、応答冒頭で「**【タスク種別】〇〇（参照: `.ai/...`）**」を宣言する。
- **知見還元（Human-in-the-Loop）**: 普遍的知見を得たら独断で書かず、[`.ai/workflows/knowledge-feedback.md`](./.ai/workflows/knowledge-feedback.md) に従い草案提示・合意後に `.ai/pitfalls/` へ追記する。
- **専門スキル**:
  - [pr-and-git-workflow](./.agents/skills/pr-and-git-workflow/SKILL.md): ブランチ作成・Conventional Commits・PR 作成・追加修正コメント手順

## 4. `AGENTS.md` 編集指針（トークン効率・SSoT 維持）

1. **行数上限（100 行以内）**: 常時ロードされるため肥大化を防ぐ。
2. **記載範囲の限定**: 全タスク共通の絶対禁止事項・主要コマンド・構成サマリー・ルーティング起点のみ。
3. **二重記載禁止**: ドメイン固有ルールや長手順は `.ai/` または `.agents/skills/` へ分離し 1 行リンクのみ置く。
4. **編集後検証**: 編集後は必ず `pnpm run check:knowledge` でリンク整合性を検証する。
