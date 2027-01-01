# Architecture

`ciderlabs`（`https://ciderlabs.link`）は、個人開発プロダクト・Zenn/Qiita 技術記事・OSS ライブラリ導入ガイドを配信する完全静的生成（SSG）ポートフォリオサイト。

## システム全体構成

- **フレームワーク**: Astro 7（`output: 'static'`, `trailingSlash: 'always'`, `i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], routing: { prefixDefaultLocale: false } }`）+ React 19 Islands（`@astrojs/react`）
- **スタイリング**: Tailwind CSS v4（`@tailwindcss/vite`）+ `zenn-content-css`
- **ホスティング**: Cloudflare Workers Static Assets（`wrangler.jsonc`、`dist/` 配信、`html_handling: 'force-trailing-slash'`、`not_found_handling: '404-page'`）
- **静的アセットキャッシュ**: `public/_headers` で `/_astro/*`・`/article-assets/*` を immutable、`/search.json`・`/en/search.json`・`/reactions.json`・`/rss.xml`・`/llms.txt`・`/llms-full.txt`・`/{docs,projects,articles}/*.md`・`/en/{docs,projects}/*.md` を `must-revalidate` に設定
- **PWA**: `public/manifest.webmanifest` と `public/sw.js`（HTML は Network-First、同一オリジン静的アセットは Stale-While-Revalidate、開発モードでは登録しない）

## ビルド時データパイプライン

実行時の外部 API 通信は最小限（クライアント側検索の `/search.json`・`/en/search.json` 取得のみ）に抑え、外部データ取得と HTML/OGP 生成をすべてビルド時に完結させる。

1. **記事同期フェーズ（`pnpm run content:sync` → `scripts/prepare.ts`）**
   - `scripts/source-index.ts`: 外部記事リポジトリ（`CONTENT_DIR` または `content-source`）の `site/config.json`・`site/overrides.json`・`articles/*.md`・`qiita/public/*.md` を Zod 検証し、公開済み記事インデックスを構築。
   - `scripts/articles.ts`: `src/lib/markdown.server.ts`（`zenn-markdown-html` + `cheerio`）で Markdown を HTML 化。相対参照アセットは SHA-256 ハッシュ化して `public/article-assets/` へ出力し、公開記事間の `.md` リンクを `/articles/<slug>/` に書き換え。
   - `scripts/reactions.ts`: `.cache/reactions.json` および `PREVIOUS_REACTIONS_URL` とマージしつつ Zenn / Qiita API から最新リアクション数を取得（失敗時は前回値を保持）。
   - 出力: `.generated/articles.json`（本文 HTML 含む完全データ）、`public/reactions.json`（次回ビルド復元用スナップショット）。
2. **CMS 取得・ページ生成フェーズ（`astro build`）**
   - `src/lib/cms.server.ts`: `microcms-js-sdk` で `projects`・`libraries` を取得し、`src/lib/schema.server.ts` の Zod スキーマで検証・正規化。`src/lib/articles.server.ts` から記事メタデータ（本文 HTML なし）を結合。ビルド時は `pending` Promise でメモ化、開発時はリクエスト毎に再取得。
   - 静的ページ出力:
     - `/`・`/en/`（`src/pages/index.astro`, `src/pages/en/index.astro`）
     - `/articles/`・`/articles/[slug]/`（`src/pages/articles/index.astro`, `src/pages/articles/[slug].astro`）
     - `/docs/`・`/docs/[slug]/`・`/en/docs/`・`/en/docs/[slug]/`（`src/pages/docs/`, `src/pages/en/docs/`）
     - `/projects/[slug]/`・`/en/projects/[slug]/`（`src/pages/projects/`, `src/pages/en/projects/`）
     - `/404.html`（`src/pages/404.astro`）
   - 静的エンドポイント出力:
     - `/search.json`・`/en/search.json`（`src/pages/search.json.ts`, `src/pages/en/search.json.ts`）
     - `/rss.xml`（`src/pages/rss.xml.ts`）
     - `/llms.txt`・`/llms-full.txt`（`src/lib/llms.server.ts`、英語翻訳がある項目は英語を優先配信）
     - `/{docs,projects,articles}/[slug].md`（日本語 Markdown）・`/en/{docs,projects}/[slug].md`（英語版がある項目の英語 Markdown）
     - `/robots.txt`（`src/pages/robots.txt.ts`）
     - `/og/default.png`・`/og/articles/[slug].png`・`/og/docs/[slug].png`・`/og/projects/[slug].png`（`src/lib/og.server.tsx` で `satori` + `@resvg/resvg-js` により PNG 生成。Google Fonts の Noto Sans JP TTF を `.generated/fonts/` にキャッシュ）

## 主要 SSoT ファイル一覧

| 責任領域                                              | SSoT ファイル                                                                                                            |
| :---------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| サイト基本情報・ナビ定義                              | `src/config/site.ts`, `src/i18n/ui.ts`                                                                                   |
| 自動翻訳パイプライン（microCMS JA→EN）                | `scripts/translate.ts`, `.github/workflows/deploy.yaml`                                                                  |
| Astro / Cloudflare 設定                               | `astro.config.mjs`, `wrangler.jsonc`, `public/_headers`                                                                  |
| microCMS API スキーマ・自動生成型                     | `microcms/projects.schema.json`, `microcms/libraries.schema.json`, `microcms-typegen.config.ts`, `src/microcms-types.ts` |
| 実行時 Zod スキーマ・型整合アサーション               | `src/lib/schema.server.ts`                                                                                               |
| CMS・記事データローダー                               | `src/lib/cms.server.ts`, `src/lib/articles.server.ts`                                                                    |
| クライアント共通ドメイン関数（URL・タグ・抜粋・日付） | `src/lib/content.ts`                                                                                                     |
| Markdown レンダリング・コピー用サニタイズ             | `src/lib/markdown.server.ts`                                                                                             |
| LLM 向けテキスト・個別 Markdown 生成                  | `src/lib/llms.server.ts`                                                                                                 |
| OGP 画像レンダリング                                  | `src/lib/og.server.tsx`                                                                                                  |
| 共通レイアウト・クライアント制御                      | `src/layouts/Base.astro`, `src/scripts/theme.ts`, `src/scripts/copy.ts`, `src/scripts/share.ts`, `src/scripts/toast.ts`  |
| スタイル・デザイントークン                            | `src/styles/global.css`, `src/styles/articles.css`, `.docs/design.md`                                                    |
