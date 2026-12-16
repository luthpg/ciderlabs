# Invariants（破壊厳禁の不変条件）

リファクタリング・機能追加・レビュー対応のいずれにおいても、以下の不変条件を絶対に破らない。

## 1. microCMS 型と Zod スキーマのコンパイル時整合

- `src/microcms-types.ts` は `microcms-typegen` の自動生成成果物であり、**手編集しない**（`biome.json` でも除外対象）。
- `src/lib/schema.server.ts` にあるコンパイル時アサーション（`_AssertVisualExhaustive`・`_AssertSchemaCompat`）を削除・緩和（`as unknown as` 等）してはならない。
- `microcms/projects.schema.json` / `microcms/libraries.schema.json` を変更した場合は、`pnpm run typegen:cms`（実 CMS 同期）および `src/lib/schema.server.ts` の更新をセットで行う。

## 2. 外部記事リポジトリの安全性・整合性

- **パストラバーサル防止**: 外部記事リポジトリ内のファイル参照は必ず `scripts/source-index.ts` の `resolveInside` を通す（シンボリックリンクを含むリポジトリ外参照を拒否する）。
- **未公開記事の誤露出防止**: `published: false` や未来の `publishedAt` を持つ記事は公開一覧に含めない。公開記事から未公開の `.md` へ相対リンクがある場合は `scripts/articles.ts` でビルドを失敗させる。
- **HTTPS 制約**: `src/lib/schema.server.ts` の `url` スキーマは `https:` プロトコルのみ許可する。外部リンク（`target="_blank"`）には必ず `rel="noopener noreferrer"` を付与する。

## 3. クライアントバンドルと React Island 境界

- **本文 HTML を React props へ渡さない**: `src/lib/articles.server.ts` の `getArticles()` は `articleSchema.parse(article)` で本文（`html` / `markdown` / `headings`）を除去してから返す。ホームや一覧の React Island に全記事本文を混入させてはならない。
- **記事本文の閲覧に JS を必須にしない**: 記事・導入ガイド・プロジェクト詳細の本文は Astro の静的 HTML として配信する。`zenn-embed-elements` は `hasMath` が真のページのみで遅延読込する。
- **URL 末尾スラッシュの統一**: `astro.config.mjs` の `trailingSlash: 'always'` および `wrangler.jsonc` の `force-trailing-slash` に従い、内部リンク生成は常に末尾 `/` 付き（`/articles/<slug>/`, `/docs/<slug>/`, `/projects/<slug>/`）にする。

## 4. 外部リアクション取得の耐障害性と表現

- **前回値保持**: `scripts/reactions.ts` は Zenn / Qiita API のレート制限（401/403/429）や 5xx 時にそのプラットフォームの後続取得を打ち切り、前回取得値と元の `fetchedAt` を維持する。失敗時に `fetchedAt` を更新してはならない。
- **前回スナップショット復元失敗時の保護**: `PREVIOUS_REACTIONS_URL` が設定されておりローカルキャッシュも無い状態で取得に失敗した場合（初回デプロイ等で未配信の 404 を除く）、公開済みサイトのリアクションを空で上書きしないようビルドをエラー終了させる。
- **合算禁止・サービス分離**: Zenn と Qiita の数値を合算して独自の人気指標にしない（`.docs/design.md`）。

## 5. フロントエンド生エラー非露出（CWE-209）と機密保護

- `src/components/Search.tsx`・`src/scripts/copy.ts`・`src/scripts/share.ts` などクライアント側 UI 通知では、例外の `error.message` やスタックを直接表示せず固定メッセージのみ出力する。
- `.env` / `.env.*` / `.dev.vars` / `.local` は AI ツールで絶対に閲覧・編集しない。
- `public/sw.js` は GET かつ同一オリジンのみをキャッシュ対象とし、キャッシュ書込失敗でネットワーク応答を握り潰さない。

## 6. SSoT / KISS・CI/CD セキュリティ

- 同一ロジック（URL 生成・タグ正規化・抜粋・日付フォーマット等）を複数箇所に複製せず `src/lib/content.ts` へ集約する。
- `.github/workflows/ci.yaml` のチェックアウトは `fetch-depth: 0` を維持し、外部記事リポジトリのチェックアウトには `persist-credentials: false` と読み取り専用トークン（`CONTENT_READ_TOKEN`）を用いる。
- ワークフロー権限は `permissions: contents: read` を原則とし、必要最小限のシークレットのみステップ単位 `env:` へ渡す。
