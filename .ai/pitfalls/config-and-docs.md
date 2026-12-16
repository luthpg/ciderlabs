# Pitfalls: Config & Docs

設定ファイル・環境変数・ドキュメント保守に関する落とし穴。

### Markdown 内への `file:///` 絶対パスリンク混入

- **NG**: `AGENTS.md`・`.ai/**/*.md`・`.agents/skills/**/*.md` に `file:///c:/Users/...` のような環境依存の絶対パスを記載する。
- **OK**: リポジトリルート基準の相対パス（`./.ai/workflows/context-selection.md` やインラインコード `src/lib/cms.server.ts`）のみを使用する。
- **理由**: 別環境や CI で参照不能になり、`pnpm run check:knowledge` の検証対象から外れたり破綻したりするため。
- **参照**: `scripts/knowledge/check-knowledge-refs.ts`, `AGENTS.md`

### `.env` 等の機密ファイルの閲覧・編集

- **NG**: デバッグや環境変数確認のために `.env`・`.env.production`・`.dev.vars`・`.local` をツールで読み取る・書き換える。
- **OK**: 必要な環境変数名と仕様は `README.md`・`src/lib/cms.server.ts`・`scripts/prepare.ts`・`microcms-typegen.config.ts` から確認し、実値の設定はユーザーに依頼する。
- **参照**: `.gitignore`, `README.md`, `microcms-typegen.config.ts`

### 環境変数追加時の `README.md` と CI ワークフロー同期漏れ

- **NG**: `scripts/prepare.ts` や `src/lib/cms.server.ts` で新しい `process.env.*` / `import.meta.env.*` を参照したのに、`README.md` と `.github/workflows/ci.yaml`・`deploy.yaml` への反映を忘れる。
- **OK**: 環境変数を追加・変更したら `README.md` の環境変数表（ローカル / GitHub Secrets / Variables）と両ワークフローの `env:` を同時に更新する。
- **参照**: `README.md`, `.github/workflows/ci.yaml`, `.github/workflows/deploy.yaml`

### `biome.json` の除外設定と自動生成ファイル・Markdown 整形の衝突

- **NG**: `src/microcms-types.ts` を手編集したり、`pnpm run check` を不用意に全体実行して無関係な既存ファイルの CRLF 差分やフォーマット差分を PR に混ぜる。
- **OK**: `src/microcms-types.ts`（`pnpm run typegen:cms` 生成物）および YAML frontmatter を持つ `.agents/skills/**/SKILL.md` は `biome.json` で除外されている。日常の検証は変更したファイルに対し `pnpm exec biome check <対象パス>` を実行する。
- **理由**: Biome 2.6 は Markdown や CSS の改行コード・テーブル幅も厳密に検査するため、無関係ファイルまで一括書き換えするとレビュー差分が汚染される。
- **参照**: `biome.json`, `package.json`, `src/microcms-types.ts`

### `tsconfig.json` の全体包含（`**/*`）によるスクリプト型エラー

- **NG**: `scripts/` 配下に型注釈や Node 組み込み型を無視した補助スクリプトを追加し、`astro build` だけ確認して `pnpm run typecheck` を忘れる。
- **OK**: `tsconfig.json` は `["**/*"]` を包含（`dist` のみ除外）し `astro/tsconfigs/strict` を適用しているため、`scripts/` 追加時も必ず `pnpm run typecheck` を通す。
- **参照**: `tsconfig.json`, `package.json`
