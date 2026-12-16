# Doc-Sync Gate（ドキュメント同期ワークフロー）

コード変更とドキュメント（`.ai/`・`.docs/`・`README.md`・`AGENTS.md`）の乖離を防ぐための 4 ステップ運用ゲート。

## 4 ステップ実行手順

1. **計画段階**: 変更対象ファイルから下の横断整合性マトリクスを引き、同時更新が必要なドキュメントを作業計画に含める。
2. **実装・レビュー段階**: 仕様・スキーマ・コマンド・環境変数・不変条件を変更した場合、同一ブランチ・同一 PR 内で対象ドキュメントを更新する。
3. **コミット前ゲート**: 以下を必ず実行し、同期漏れと参照切れを機械検証する。
   - `pnpm run check:doc-sync`（変更対象に応じた同期候補と必須チェックを確認）
   - `git diff --stat`（無関係ファイルへの波及や更新漏れを目視確認）
   - `pnpm run check:knowledge`（参照切れ 0 件を確認）
4. **品質検証**:
   - `AGENTS.md` が 100 行以内、変更した `.ai/` ファイルが 200 行以内目安に収まっていること。
   - 絶対パス（`file:///`）や未確認のコマンド・ファイルパスが混入していないこと。
   - 変更した全ファイルで `pnpm exec biome check --no-errors-on-unmatched <対象パス>` と `pnpm run typecheck` が通過すること（`biome.json` 除外対象の `SKILL.md`・`src/microcms-types.ts` のみ変更時は Biome をスキップし、`SKILL.md` は YAML frontmatter と `check:knowledge` で検証する）。

## 横断整合性チェックマトリクス

`scripts/knowledge/check-doc-sync.ts` のルールと対応させている。

| 変更領域                                                                                                                                                                            | レベル                  | 確認・同期対象ドキュメント                                                             |
| :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------- | :------------------------------------------------------------------------------------- |
| `microcms/*.schema.json`, `microcms-typegen.config.ts`                                                                                                                              | `REQUIRED`              | `.ai/domain.md`（必須）, `README.md`                                                   |
| `src/microcms-types.ts`, `src/lib/schema.server.ts`, `src/lib/cms.server.ts`                                                                                                        | `RECOMMENDED`           | `.ai/domain.md`, `.ai/architecture.md`, `.ai/pitfalls/cms-and-content-pipeline.md`     |
| `scripts/prepare.ts`, `scripts/source-index.ts`, `scripts/articles.ts`, `scripts/reactions.ts`, `src/lib/articles.server.ts`, `src/lib/markdown.server.ts`, `src/lib/og.server.tsx` | `RECOMMENDED`           | `.ai/architecture.md`, `.ai/invariants.md`, `.ai/pitfalls/cms-and-content-pipeline.md` |
| `src/styles/*.css`, `src/layouts/Base.astro`, `src/scripts/*.ts`, `public/sw.js`, `public/manifest.webmanifest`, `public/_headers`                                                  | `CHECK_IF_SPEC_CHANGED` | `.docs/design.md`, `.ai/patterns.md`, `.ai/pitfalls/astro-ui-and-pwa.md`               |
| `astro.config.mjs`, `wrangler.jsonc`, `src/config/site.ts`, `src/pages/**`                                                                                                          | `CHECK_IF_SPEC_CHANGED` | `.ai/architecture.md`, `README.md`                                                     |
| `.github/workflows/*.yaml`, `package.json`, `biome.json`, `tsconfig.json`                                                                                                           | `RECOMMENDED`           | `AGENTS.md`, `.ai/testing.md`, `.ai/pitfalls/workflow-ci.md`, `README.md`              |
| `AGENTS.md`, `.ai/**`, `.agents/skills/**`, `scripts/knowledge/**`                                                                                                                  | `CHECK_IF_SPEC_CHANGED` | `.ai/README.md`, `.ai/workflows/context-selection.md`, `.ai/pitfalls.md`               |

## CI 連携

`.github/workflows/ci.yaml` では `pnpm run check:knowledge` と `pnpm run check:doc-sync -- --base ... --ci` が自動実行される。`REQUIRED` レベルの対象ドキュメントが未更新の場合は CI が失敗する。
