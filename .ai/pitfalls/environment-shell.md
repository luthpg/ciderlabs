# Pitfalls: Environment & Shell

ローカル開発環境（特に Windows PowerShell）および実行ランタイムに関する落とし穴。

### Windows PowerShell 5.1 でのシェル構文・文字化け（BOM / Shift-JIS）

- **NG**: Windows PowerShell 5.1 環境で `&&` / `||`・`rm -rf`・`head` 等の bash 構文を使う、あるいは `Set-Content` 既定エンコーディングで日本語 PR 本文を書き出し文字化け・UTF-8 BOM 混入を起こす。
- **OK**: コマンド連結には `;` と `$LASTEXITCODE` を使い、日本語テキストの一時ファイル出力は `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))` で BOM なし UTF-8 とする。
- **参照**: `.agents/skills/pr-and-git-workflow/SKILL.md`

### 開発サーバーのフォアグラウンド起動によるターミナル占有

- **NG**: エージェント作業中に `pnpm run dev` や `astro dev` をフォアグラウンドのまま起動してセッションをブロックする。
- **OK**: 開発サーバーを常駐させる場合は `pnpm run content:sync` で記事を同期してから `pnpm exec astro dev --background` を使い、`astro dev status`・`astro dev logs`・`astro dev stop` でライフサイクルを管理する。
- **参照**: `AGENTS.md`, `package.json`

### TypeScript スクリプト実行時の `tsx` ローダーと `.env` 読み込み

- **NG**: `node scripts/prepare.ts` のように `tsx` を指定せず実行して実行時エラーになる、あるいは `check:knowledge` のような `.env` 不要スクリプトに `--env-file-if-exists=.env` を付けてしまう。
- **OK**: `scripts/prepare.ts` は `node --env-file-if-exists=.env --import tsx`、ナレッジ検証スクリプト（`scripts/knowledge/*.ts`）は `.env` に触れず `node --import tsx` で実行する。
- **参照**: `package.json`, `scripts/prepare.ts`

### パッケージマネージャの混在（npm / yarn 実行）

- **NG**: `npm install` や `npx` でロックファイルを不整合にしたり `pnpm-workspace.yaml` の `allowBuilds` 設定（`esbuild`, `workerd`）を迂回する。
- **OK**: 依存管理・スクリプト実行はすべて `pnpm`（`pnpm install`, `pnpm run ...`, `pnpm exec ...`）に統一する。
- **参照**: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`
