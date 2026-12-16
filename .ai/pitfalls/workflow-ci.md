# Pitfalls: CI & Deploy Workflows

`.github/workflows/ci.yaml` および `.github/workflows/deploy.yaml` に関する落とし穴。

### `actions/checkout` の shallow clone による `check:doc-sync` 失敗

- **NG**: `.github/workflows/ci.yaml` で `actions/checkout@v4` を既定（`fetch-depth: 1`）のまま実行し、`git diff origin/<base>...HEAD` がマージベースを見つけられず失敗する。
- **OK**: `ci.yaml` のリポジトリチェックアウトには必ず `fetch-depth: 0` を設定する。
- **参照**: `.github/workflows/ci.yaml`, `scripts/knowledge/check-doc-sync.ts`

### `workflow_dispatch` 実行時の `GITHUB_BASE_REF` 空文字

- **NG**: `ci.yaml` で無条件に `--base "origin/$GITHUB_BASE_REF"` を渡し、`workflow_dispatch` 手動実行時に `origin/` となって失敗する。
- **OK**: `github.event_name == 'pull_request'` のときだけ `origin/${{ github.base_ref }}` を使い、それ以外は `HEAD~1` を指定する。
- **参照**: `.github/workflows/ci.yaml`, `scripts/knowledge/check-doc-sync.ts`

### 外部記事リポジトリのトークン権限と認証情報残留

- **NG**: 外部記事リポジトリのチェックアウトに `persist-credentials: true`（既定）を残したり、広範な PAT をワークフロー全体へ公開する。
- **OK**: 記事リポジトリ用ステップでは `persist-credentials: false` を明示し、`Contents: Read-only` に絞った `CONTENT_READ_TOKEN` のみ渡す。ワークフロー既定権限は `permissions: contents: read` を維持する。
- **参照**: `.github/workflows/ci.yaml`, `.github/workflows/deploy.yaml`, `README.md`

### ビルド・デプロイ間での環境変数やキャッシュキーのズレ

- **NG**: `ci.yaml` と `deploy.yaml` の片方だけ Node バージョン・`og-fonts-v1` キャッシュ・`reactions-v1-` キャッシュ・`build` の環境変数を変更して不整合を起こす。
- **OK**: ビルド条件やキャッシュ設定を変更する際は `ci.yaml` と `deploy.yaml` の両方を並べて確認し、デプロイ側のみ `actions/cache/save@v4` でリアクションキャッシュを保存する構成を維持する。
- **参照**: `.github/workflows/ci.yaml`, `.github/workflows/deploy.yaml`
