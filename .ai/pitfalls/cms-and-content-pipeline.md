# Pitfalls: CMS & Content Pipeline

microCMS・外部記事リポジトリ同期・リアクション取得・OGP 画像生成パイプラインに関する落とし穴。

### microCMS スキーマ・自動生成型・Zod スキーマの 3 点不整合

- **NG**: `microcms/projects.schema.json` や `microcms/libraries.schema.json` だけ、あるいは `src/lib/schema.server.ts` だけを更新し、`src/microcms-types.ts` との型整合が崩れる。
- **OK**: CMS スキーマ変更時は (1) `microcms/*.schema.json` 更新、(2) 実 microCMS 反映後に `pnpm run typegen:cms` で `src/microcms-types.ts` 再生成、(3) `src/lib/schema.server.ts`（`projectVisualValues`・`projectSchema`・`librarySchema`）更新、(4) `pnpm run typecheck` & `pnpm run check:cms` 通過、の順で 3 点を同期する。
- **参照**: `microcms/projects.schema.json`, `microcms/libraries.schema.json`, `src/microcms-types.ts`, `src/lib/schema.server.ts`

### 外部記事リポジトリ参照時のパストラバーサル

- **NG**: `CONTENT_DIR` 配下の記事・画像・JSON を `path.resolve()` だけで読み込み、`../` やシンボリックリンクによるリポジトリ外ファイル読み取りを許す。
- **OK**: 外部記事リポジトリ内のすべてのパス解決は `scripts/source-index.ts` の `resolveInside(root, relative)`（`realpath` 後に `path.relative` 検証）を経由させる。
- **参照**: `scripts/source-index.ts`, `scripts/articles.ts`

### 未公開記事への相対 `.md` リンクとアセット拡張子未対応

- **NG**: 公開記事から非公開・未来日公開の `.md` 記事へ相対リンクを張ったまま同期を通す、または `public/article-assets/` に旧アセットを残す。
- **OK**: `scripts/prepare.ts` で毎回 `public/article-assets` をクリーン生成し、`scripts/articles.ts` で未公開記事リンクおよび許可拡張子外（`.png/.jpg/.jpeg/.webp/.gif/.avif/.svg/.pdf` 以外）をビルドエラーとして止める仕様を維持する。
- **参照**: `scripts/prepare.ts`, `scripts/articles.ts`

### リアクション取得失敗時の前回値消失・`fetchedAt` 上書き

- **NG**: Zenn / Qiita API のレート制限（429）や 5xx 失敗時に空オブジェクトや現在時刻の `fetchedAt` でキャッシュを上書きする。
- **OK**: `scripts/reactions.ts` の通り、失敗時は前回取得値と元の `fetchedAt` を維持し、401/403/429/5xx 発生時は当該プラットフォームの残リクエストを即打ち切る。ローカルキャッシュ無しで `PREVIOUS_REACTIONS_URL` 復元にも失敗した場合（未配信の 404 を除く）はビルドを中断して公開値を保護する。
- **参照**: `scripts/reactions.ts`, `scripts/prepare.ts`

### Satori OGP 生成のフォント取得（TTF 必須・キャッシュ活用）

- **NG**: Google Fonts API にモダンブラウザの User-Agent を送って WOFF2 を受け取り、`satori` のパースに失敗する。
- **OK**: `src/lib/og.server.tsx` の通り TTF を返す User-Agent で取得し、`.generated/fonts/NotoSansJP-{500,700}.ttf` にキャッシュして再利用する（CI では `og-fonts-v1` キャッシュを使用）。
- **参照**: `src/lib/og.server.tsx`, `.github/workflows/ci.yaml`, `.github/workflows/deploy.yaml`
