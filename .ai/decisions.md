# Architectural Decisions（ADR 要約）

`ciderlabs` の現行実装に反映されている主要な設計判断と理由。方針変更（replan）時はこれらとの整合を確認する。

## ADR-01: 完全静的生成（Astro Static Output）+ Cloudflare Workers Static Assets

- **決定**: サーバーサイドランタイムを持たず、`astro.config.mjs` の `output: 'static'` で全ページ・検索 JSON・OGP PNG を事前生成し、Cloudflare Workers Static Assets（`wrangler.jsonc`）で配信する。
- **理由**: 個人ポートフォリオ＋技術ドキュメントは閲覧頻度に比べて更新頻度が低く、SSG により配信レイテンシ・セキュリティ攻撃面・運用コストを最小化できる。更新は GitHub Actions（`deploy.yaml`）の `push` / `repository_dispatch`（`microcms-update`, `articles-update`）/ 日次 `schedule` で自動化する。

## ADR-02: コンテンツのハイブリッド管理（microCMS × 外部記事リポジトリ）

- **決定**: 開発物（`projects`）と OSS 導入ガイド（`libraries`）は microCMS で管理し、技術記事（`articles`）は Zenn / Qiita 原稿を管理する外部 Git リポジトリ（`CONTENT_REPOSITORY`）からビルド時に取り込む。
- **理由**: 記事は既存の Zenn / Qiita 執筆フロー（Markdown + Git 管理）をそのまま SSoT とし二重執筆を避ける一方、ポートフォリオ用のプロダクト・ライブラリ定義はスキーマ管理しやすい microCMS に分離した。

## ADR-03: `microcms-typegen` と Zod による二重ガード（ビルド時 + 型チェック時）

- **決定**: `microcms-typegen` で生成した `src/microcms-types.ts` と `src/lib/schema.server.ts` の Zod スキーマを `_AssertSchemaCompat`・`_AssertVisualExhaustive` で静的に突合する。
- **理由**: microCMS 管理画面側でフィールド変更が起きた際に、PR の CI（`pnpm run check:cms`）および `pnpm run typecheck` の段階で不整合を即検知し、実行時・デプロイ後の破損を防ぐ。

## ADR-04: リアクション数のビルド時キャッシュ＆前回値フォールバック

- **決定**: ブラウザから Zenn / Qiita API を直接叩かず、`scripts/reactions.ts` がビルド時に集計し `.cache/reactions.json`（CI キャッシュ）と公開済み `PREVIOUS_REACTIONS_URL`（`public/reactions.json`）をマージして前回値を保持する。
- **理由**: クライアント側の CORS・レート制限・閲覧待ちを排除しつつ、API 一時障害時にも前回取得値と正確な取得日時を維持できる。

## ADR-05: Satori + `@resvg/resvg-js` によるビルド時動的 OGP 生成

- **決定**: ページ種別ごとの OGP 画像（1200×630 PNG）を外部画像ストレージに置かず、`src/lib/og.server.tsx` と `src/pages/og/**/*.png.ts` でビルド時に生成する。Noto Sans JP TTF は `.generated/fonts/` にキャッシュする。
- **理由**: 記事やプロジェクト追加のたびに OGP 画像を手作業で作成する必要がなくなり、ブランドカラーと最新タイトルに常に追従できる。

## ADR-06: 静的 HTML 優先 + 最小限の React Island と Vanilla 委譲スクリプト

- **決定**: 本文描画やナビゲーションは Astro 静的 HTML に留め、検索（`Search.tsx`）と一覧フィルタ（`ArticleList.tsx`, `LibraryList.tsx`）のみ React Island とし、テーマ切替・コピー・Web Share は軽量な Vanilla TS（`src/scripts/*.ts`）で実装する。
- **理由**: 記事閲覧時の初期 JS 転送量を抑え、JS 無効・低速環境でも記事や導入ガイドの可読性を損なわないようにする（`.docs/design.md`）。

## ADR-07: ローカルナレッジ基盤の 4 層分離と機械検証

- **決定**: `AGENTS.md`（100 行以内）・`.ai/`・`.agents/skills/`・`.docs/` に知識を分離し、外部依存なしの `scripts/knowledge/`（`check:knowledge` / `check:doc-sync`）を CI ゲートへ組み込む。
- **理由**: AI エージェントのトークン消費を抑えつつ、ドキュメント参照切れと仕様同期漏れを機械的に防ぐ。

## ADR-08: 多言語化（SSoT 同居ハイブリッド × Gemini 自動英訳・バックオフリトライ＆Fail-Open）

- **決定**: 英語版コンテンツは原文の SSoT と同じ場所へ格納する（`projects`・`libraries` は microCMS 既存 API へ `*En` フィールド＋`translationHash`＋`translationStatus` を追加、`articles` は外部記事リポジトリの `translations/en/<slug>.md` に配置）。翻訳（書き込み）とサイト生成（読み取り）を分離し、Gemini API（Structured Outputs）による自動公開＋`locked` フラグによる手動修正保護を採用する。使用する AI モデルは環境変数（例: `GEMINI_MODEL`）でのみ選択可能とし、ワークフロー入力や CLI 引数での上書きは行わない。
- **失敗耐性**: 専用の失敗キュー DB は持たず、`sourceHash` の不一致・未翻訳状態自体を冪等なリトライキューとして扱う。一時障害（429/5xx/タイムアウト）は `Retry-After` 優先の Exponential Backoff + Full Jitter（最大 4 回）、出力品質エラーは最大 1–2 回のプロンプト再試行、認証エラーや連続失敗時はサーキットブレーカーで安全打ち切りとする。1 件ごとに確定保存してデプロイはブロックせず（Fail-Open）、取りこぼしは日次 `schedule` での自動回収、または `workflow_dispatch` / ローカル CLI から手動リトライする。
- **理由**: 現行のハイブリッド管理（ADR-02）および API 障害時の前回値保護思想（ADR-04）と整合しつつ、長文記事の Git 編集体験・diff 追跡性と microCMS の容量制限回避を両立できる。

## ADR-09: `llms.txt`・`llms-full.txt`・個別 `.md` エンドポイントのビルド時静的生成

- **決定**: 既存の `sanitizeMarkdownForCopy()`（`src/lib/markdown.server.ts`）を人間向けコピー機能と LLM 向け配信の共通 SSoT とし、`src/lib/llms.server.ts` を通じて `/llms.txt`（llmstxt.org 準拠インデックス）、`/llms-full.txt`（ライブラリ導入ガイド・プロダクト概要の全文結合）、および個別 `.md` エンドポイント（`/docs/[slug].md`, `/projects/[slug].md`, `/articles/[slug].md`）をビルド時に静的生成する。英語版導入（Phase 2 以降）では `/llms.txt`・`/llms-full.txt` を英語主軸へ拡張する。
- **理由**: AI コーディングエージェントや LLM が HTML ノイズなしで正確な導入ガイド・記事を参照できるようにしつつ、既存の Markdown サニタイズ処理を二重化せずに維持できる。
