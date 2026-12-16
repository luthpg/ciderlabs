# Pitfalls Index（ドメイン別落とし穴索引）

作業領域に応じて、該当するドメインファイルのみオンデマンドで読み込む。新しい落とし穴を追加する場合は必ず `.ai/workflows/knowledge-feedback.md` の手順（草案提示 → ユーザー合意）に従う。

## ドメイン別ファイル一覧

| ドメイン                     | ファイル                                   | 主なカバー範囲                                                                                      |
| :--------------------------- | :----------------------------------------- | :-------------------------------------------------------------------------------------------------- |
| レビュー・行動ガードレール   | `.ai/pitfalls/review-and-guardrails.md`    | 外部 AI 指摘の盲従禁止、SSoT/KISS、Doc-Sync、型アサーション禁止、検証失敗時の対応                   |
| 設定・環境変数・ドキュメント | `.ai/pitfalls/config-and-docs.md`          | `file:///` 禁止、`.env` 非閲覧、環境変数と `README.md`/CI 同期、`biome.json`/`tsconfig.json`        |
| Astro UI・CSS・PWA           | `.ai/pitfalls/astro-ui-and-pwa.md`         | Tailwind v4 `@theme`、ダークモード FOUC、React Island 境界、`sw.js`/`_headers`、日本語組版          |
| CMS・記事・OGP パイプライン  | `.ai/pitfalls/cms-and-content-pipeline.md` | microCMS 3 点同期、`resolveInside`、未公開記事リンク、リアクション前回値、Satori フォントキャッシュ |
| CI / デプロイワークフロー    | `.ai/pitfalls/workflow-ci.md`              | `ci.yaml`/`deploy.yaml` 整合、`fetch-depth: 0`、`persist-credentials: false`、シークレット最小権限  |
| 開発環境・シェル             | `.ai/pitfalls/environment-shell.md`        | Windows PowerShell、BOM なし UTF-8、`pnpm`、`astro dev --background`、`node --import tsx`           |

## キーワード逆引き索引

- **`as unknown as` / 型ごまかし / 外部レビュー / 二重チェック** → `.ai/pitfalls/review-and-guardrails.md`
- **`.env` / `file:///` / `biome.json` / `tsconfig.json` / `src/microcms-types.ts` 除外** → `.ai/pitfalls/config-and-docs.md`
- **`@theme` / ダークモード / FOUC / `sw.js` / `_headers` / 表横スクロール / React props** → `.ai/pitfalls/astro-ui-and-pwa.md`
- **`microcms-typegen` / `projectVisualValues` / `resolveInside` / `reactions.json` / Satori / `.generated/fonts`** → `.ai/pitfalls/cms-and-content-pipeline.md`
- **`fetch-depth: 0` / `ci.yaml` / `deploy.yaml` / `CONTENT_READ_TOKEN` / `GITHUB_BASE_REF`** → `.ai/pitfalls/workflow-ci.md`
- **PowerShell / CRLF / UTF-8 BOM / `astro dev --background` / `tsx`** → `.ai/pitfalls/environment-shell.md`
