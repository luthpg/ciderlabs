# Pitfalls: Astro UI, Styles & PWA

Astro ページ・React Island・Tailwind CSS v4・ダークモード・PWA 運用に関する落とし穴。

### React Island の props へ記事本文 HTML を渡してバンドル肥大化

- **NG**: `getArticleDocuments()` の結果（`html`・`markdown` を含む）をそのまま `ArticleList.tsx` や `HomeSections.tsx` 等の React コンポーネントへ渡す。
- **OK**: 一覧・ホーム・検索生成には必ず `src/lib/articles.server.ts` の `getArticles()`（`articleSchema` で本文を除去済み）を使う。本文 HTML は `src/pages/articles/[slug].astro` の静的 HTML のみで描画する。
- **参照**: `src/lib/articles.server.ts`, `src/components/ArticleList.tsx`, `src/pages/articles/[slug].astro`

### Tailwind v4 `@theme` をバイパスした任意カラー直書きとダークモード破綻

- **NG**: コンポーネントや CSS に `#ffffff` や `#35654e` などの生カラーコードを直接書き、ダークモード（`html[data-theme="dark"]`）で読めない文字色・背景色を生む。
- **OK**: 色とフォントは `src/styles/global.css` の `@theme` と `html[data-theme="dark"]` のセマンティックトークン（`surface`, `card`, `ink`, `body`, `muted`, `primary`, `line` 等）を使う。
- **参照**: `src/styles/global.css`, `.docs/design.md`

### テーマ初期化と `theme-color` の二重管理・FOUC 発生

- **NG**: テーマ適用を外部バンドルスクリプト（`src/scripts/theme.ts`）のみに任せ、初期描画時にライト画面が一瞬フラッシュする（FOUC）。または `theme-color` の色値を片方だけ変える。
- **OK**: 初期テーマと `meta[name="theme-color"]` の即時適用は `src/layouts/Base.astro` の `<script is:inline>` が担い、トグル操作と `prefers-color-scheme` 追従を `src/scripts/theme.ts` に合わせる。色値を変更する場合は両方を同期する。
- **参照**: `src/layouts/Base.astro`, `src/scripts/theme.ts`

### 日本語組版・長い表・長い URL によるモバイル横スクロール

- **NG**: 全体に `word-break: break-all` を掛けて日本語の読みやすさを壊す、または Markdown の表やコードブロックが 320px 画面ではみ出してページ全体の横スクロールを発生させる。
- **OK**: 本文は `overflow-wrap: break-word`・見出しは `word-break: auto-phrase` を維持し、表は `src/lib/markdown.server.ts` で自動ラップされる `.table-scroll` 内、コードとインストールコマンドは専用コンテナ内のみで横スクロールさせる。
- **参照**: `src/styles/global.css`, `src/styles/articles.css`, `src/lib/markdown.server.ts`

### Service Worker キャッシュと `public/_headers`・開発モードの干渉

- **NG**: 開発サーバー（`import.meta.env.DEV`）でも `public/sw.js` を登録してしまう、または `public/sw.js` でクロスオリジンや POST リクエストまでキャッシュし、キャッシュ失敗時にネットワーク応答を失敗させる。
- **OK**: `src/layouts/Base.astro` では `!import.meta.env.DEV` のみ登録する。`public/sw.js` は GET・同一オリジン限定とし、キャッシュ更新は `event.waitUntil` 内で非同期・例外捕捉する。配信キャッシュヘッダ変更時は `public/_headers` も合わせて見直す。
- **参照**: `public/sw.js`, `public/_headers`, `src/layouts/Base.astro`

### URL 末尾スラッシュの不統一による不要リダイレクト

- **NG**: 内部リンクを `/articles/foo` や `/docs/bar` のように末尾スラッシュ無しで生成する。
- **OK**: `astro.config.mjs`（`trailingSlash: 'always'`）と `wrangler.jsonc`（`force-trailing-slash`）に合わせ、リンクは必ず `src/lib/content.ts` の `docHref`・`projectDetailHref`・末尾 `/` 付きパスで生成する。
- **参照**: `astro.config.mjs`, `wrangler.jsonc`, `src/lib/content.ts`
