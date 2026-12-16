---
name: pr-and-git-workflow
description: ciderlabs リポジトリにおけるブランチ作成、Conventional Commits、コミット前検証、PR 作成、および追加修正時の PR コメント運用手順。
---

# PR & Git Workflow（ciderlabs）

## 1. ブランチ作成ルール

- `main` への直接コミット・直接プッシュは禁止。必ず最新の `origin/main` からトピックブランチを切る。
- ブランチ命名規則:
  - 機能追加: `feat/<short-kebab-topic>`（Issue 紐づけ時は `feat/issue-<num>-<topic>`）
  - 不具合修正: `fix/<short-kebab-topic>`
  - 保守・基盤整備・依存更新: `chore/<short-kebab-topic>`
  - ドキュメント整備: `docs/<short-kebab-topic>`
  - リファクタリング: `refactor/<short-kebab-topic>`

## 2. Conventional Commits

過去の履歴に合わせ、`<type>(<optional-scope>): <概要>` 形式で記述する。

- `feat`: 新機能・UI 機能追加（例: `feat(cms): microcms-typegenの導入`）
- `fix`: バグ・レイアウト崩れ修正（例: `fix(ui): モバイル表示時の表横スクロール修正`）
- `chore`: 基盤整備・設定更新・依存管理
- `docs`: ドキュメント・ナレッジ更新
- `refactor`: 挙動を変えない構造改善
- `ci`: `.github/workflows/` の変更

## 3. コミット前ゲート（必須）

コミット前に以下を必ず通過させ、`git status` と `git diff --stat` で意図しないファイル（`.env`、生成キャッシュ、無関係ファイルの整形差分）が混ざっていないことを確認する。

1. `pnpm run typecheck`
2. 変更対象ファイルの `pnpm exec biome check --no-errors-on-unmatched <対象パス...>`（`biome.json` 除外対象の `SKILL.md`・`src/microcms-types.ts` のみ変更時はスキップ可）
3. `pnpm run check:doc-sync -- --ci`（`REQUIRED` 未更新が 0 件であることをコミット前に確認）
4. `pnpm run check:knowledge`
5. 変更範囲に応じて `pnpm run check:cms` / `pnpm run build`

## 4. PR 作成テンプレート

```markdown
## 概要
- 何をなぜ変更したか（背景・目的を簡潔に）

## 主な変更内容
- 変更点 1
- 変更点 2

## 検証結果
- [ ] `pnpm run typecheck`
- [ ] `pnpm exec biome check <対象パス>`
- [ ] `pnpm run check:knowledge`
- [ ] `pnpm run check:doc-sync`
- [ ] （該当時）`pnpm run check:cms` / `pnpm run build`

## 補足・確認事項
- レビュアーに確認してほしい点や残課題があれば記載
```

## 5. Windows PowerShell での日本語 PR 本文作成（文字化け・BOM 防止）

Windows 環境では `gh pr create --body "..."` に日本語・改行・バッククォートを直接渡すと文字化けやシェル展開事故が起きやすいため、ヒアストリング（`@' ... '@`）と BOM なし UTF-8 一時ファイルを使う。

```powershell
$body = @'
## 概要
- 変更内容の要約
'@

$tmp = Join-Path $env:TEMP 'pr-body.md'
[System.IO.File]::WriteAllText($tmp, $body, [System.Text.UTF8Encoding]::new($false))
gh pr create --base main --title "chore: ..." --body-file $tmp
Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
```

## 6. 追加修正時の PR コメント義務

PR 作成後にレビュー指摘対応や CI 修正の追加コミットをプッシュした場合は、必ず PR にコメントを投稿して以下を報告する（同様に `--body-file` + BOM なし UTF-8 を使用）。

- 対応した指摘内容・原因
- 変更したファイルと対応コミットハッシュ
- 再実行した検証コマンドと結果
