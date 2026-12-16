# Implementation Patterns

`ciderlabs` で標準採用している実装パターン索引。新規コードは必ず既存パターンに揃える。

## 1. Astro 静的ページ + React Island 分担

- ページ骨格・SEO メタタグ・OGP・記事/ドキュメント本文はすべて Astro（`.astro`）で静的 HTML 出力する（`src/layouts/Base.astro`, `src/pages/**/*.astro`）。
- 動的ルートは `export const getStaticPaths = (...) satisfies GetStaticPaths;` で型安全に生成する。
- クライアントインタラクションが必要な箇所のみ React Island（`client:load`）を配置する:
  - 全ページヘッダー検索: `src/components/Search.tsx`（`<dialog>` モーダル、`Ctrl/Cmd + K`、初回オープン時に `/search.json` を 1 回だけ遅延フェッチして `request.current` でキャッシュ）
  - 記事一覧フィルタ: `src/components/ArticleList.tsx`（ホーム `/` では `showFilters={false}` で静的描画、`/articles/` で `client:load`）
  - ライブラリ一覧フィルタ: `src/components/LibraryList.tsx`（`/docs/` で `client:load`、`buildLibrarySearchText` で GAS ⇔ Google Apps Script エイリアス検索に対応）

## 2. microCMS + `microcms-typegen` + Zod 検証

- 型生成設定は `microcms-typegen.config.ts`（`trustReadFieldConstraints: true`、`output: './src/microcms-types.ts'`）。
- `src/lib/cms.server.ts` で `createClient<MainServiceSchema>()` を生成し、取得直後に `projectSchema` / `librarySchema` で Zod パースする。
- 型とスキーマの乖離は `src/lib/schema.server.ts` の `_AssertVisualExhaustive` と `_AssertSchemaCompat` で `pnpm run typecheck` 時に検知する。

## 3. Markdown 変換とコピー用サニタイズ（`src/lib/markdown.server.ts`）

- `zenn-markdown-html`（`embedOrigin: 'https://embed.zenn.studio'`）で HTML 化した後、`cheerio` で後処理する:
  - `h2, h3` へ重複しない `id` を補完し目次配列 `headings` を抽出
  - `a[target="_blank"]` へ `rel="noopener noreferrer"`、`img` へ `loading="lazy" decoding="async"`
  - `table` を `.table-scroll` でラップし、45 文字超のセルに `.table-cell-long` を付与
  - `span.zenn-embedded` に外部リンクフォールバック（`.embed-fallback-link`）を追記
  - `pre > code` にファイル名バー・拡張子バッジ・コピーボタン（`data-copy-code`）を付与
- `sanitizeMarkdownForCopy()` はコードフェンスとインラインコードを保護しつつ HTML コメントと Markdown 参照コメントを除去し、LLM/ドキュメント貼り付け用の整形済み Markdown を生成する（`src/components/CopyMarkdownButton.astro`）。

## 4. Tailwind CSS v4 + テーマ切替（Light / Dark）

- カラー・フォントトークンは `src/styles/global.css` の `@theme` と `html[data-theme="dark"]` で一元定義する（コンポーネント単位で任意カラーを直書きしない）。
- 記事・ドキュメント固有スタイルは `src/styles/articles.css` に分離する。
- FOUC 防止のため、`src/layouts/Base.astro` の `<head>` 内インラインスクリプトで初期 `data-theme` と `<meta name="theme-color">` を同期設定し、ボタン操作と `prefers-color-scheme` 追従は `src/scripts/theme.ts` が担う。

## 5. クライアントイベント委譲（Vanilla TS）

- `src/layouts/Base.astro` から `src/scripts/copy.ts`・`src/scripts/theme.ts`・`src/scripts/share.ts` を読み込み、`document.addEventListener('click', ...)` のイベント委譲で処理する:
  - コピー: `data-copy` / `data-copy-code` + `WeakMap` タイマー + `showToast()`（`src/scripts/toast.ts`, `#copy-status`）
  - 共有: `data-share`（`navigator.share` 優先、`AbortError` は無視、その他失敗または非対応時は URL クリップボードコピーへフォールバック）
- 通知は必ず `#copy-status`（`role="status" aria-live="polite"`）経由の固定文言とする。

## 6. ビルド時 OGP 画像生成と PWA アイコン

- `src/lib/og.server.tsx` の `renderOgImage()` + `ogPngResponse()` を各 `src/pages/og/**/*.png.ts` から呼び出す。フォントは `.generated/fonts/` にキャッシュし、CI では `actions/cache@v4`（`og-fonts-v1`）で再利用する。
- PWA アイコン生成は `scripts/generate-pwa-icons.ts` で `public/favicon.svg` から `public/icons/*.png` を生成する。

## 7. コーディング規約

- Linter / Formatter は `biome.json`（2 スペース、シングルクォート、import 自動整理、`recommended`）。
- 厳密等価（`===` / `!==`）を基本とし、nullish 判定のみ `== null` / `!= null` を許容する。
- Astro 公式リファレンスが必要な場合は `https://docs.astro.build` を参照する。
