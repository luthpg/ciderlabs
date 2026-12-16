# Pitfalls: Review & Guardrails

コードレビュー対応・リファクタリング・日常実装で守るべき行動ガードレール上の落とし穴。

### 外部レビュー指摘や AI 提案への盲従による先走り修正

- **NG**: 外部レビューコメントや自動指摘を受け取った直後に妥当性検証・方針合意なしでコード変更を開始する。
- **OK**: 指摘が現行実装・`.ai/invariants.md`・`.docs/design.md` と整合するか検証し、対応要否と修正方針案を提示してユーザーの明示承認後に着手する。
- **理由**: 誤検知やプロジェクト固有の意図（SSG 構成・型アサーション設計等）を壊す修正を防ぐため。
- **参照**: `AGENTS.md`, `.ai/invariants.md`

### `as unknown as` や `!` による型チェックの場当たり回避

- **NG**: TypeScript の型エラーや microCMS 型との差分を `as unknown as`・`any`・非 null アサーション（`!`）で黙らせる。
- **OK**: Zod パース結果や型ガード（`== null` チェック等）で安全に絞り込み、スキーマ不一致は `microcms-typegen` と `src/lib/schema.server.ts` の整合として根本修正する。
- **理由**: `src/lib/schema.server.ts` の `_AssertSchemaCompat` 等が提供するビルド時安全網が無効化され、Biome の `noNonNullAssertion` 違反も招くため。
- **参照**: `src/lib/schema.server.ts`, `biome.json`

### 「念のため」の二重保存・二重チェックによる SSoT 崩壊

- **NG**: URL 生成・タグ正規化・日付整形・記事抜粋などのロジックをコンポーネントやページごとにコピーして独自実装する。
- **OK**: ドメイン共通ロジックは `src/lib/content.ts` に一本化し、UI・ページ・エンドポイント（`src/pages/search.json.ts` 等）から共有利用する。
- **理由**: 表記揺れや trailing slash 不整合など、片方だけ修正漏れるバグの温床になるため。
- **参照**: `src/lib/content.ts`, `src/pages/search.json.ts`

### 検証・ビルド失敗時のプロダクションコード独断改変

- **NG**: `typecheck` / `check:cms` / `build` が失敗した際に、原因共有せず制約緩和やプロダクションコードの仕様変更で無理やり通す。
- **OK**: まず入力データ・環境変数・スキーマ差分・生成物鮮度を疑い、プロダクション側の修正が必要な場合は事象・原因・修正案を報告して合意を得る。
- **参照**: `AGENTS.md`, `.ai/testing.md`

### コード変更後の Doc-Sync と参照整合性チェック漏れ

- **NG**: スキーマ・コマンド・CI 設定を変更したのに `README.md` や `.ai/` を更新せずコミットする。
- **OK**: コミット前に必ず `pnpm run check:doc-sync` と `pnpm run check:knowledge` を実行し、同期漏れ・リンク切れを 0 件にしてからコミットする。
- **参照**: `.ai/workflows/doc-sync.md`, `scripts/knowledge/check-doc-sync.ts`

### クライアント UI への生エラー露出（CWE-209）

- **NG**: `fetch` 失敗やクリップボード / Web Share 失敗時に `error.message` をトースト通知やアラート文言へ直接表示する。
- **OK**: `src/components/Search.tsx` や `src/scripts/copy.ts` と同様に、設計済みの固定日本語メッセージのみを表示する。
- **参照**: `src/components/Search.tsx`, `src/scripts/copy.ts`, `src/scripts/share.ts`
