# Domain Model

`ciderlabs` が扱う 3 大コンテンツ（Projects / Libraries / Articles）と補助モデルの定義・制約・導出ルール。すべての実行時検証は `src/lib/schema.server.ts` が SSoT。

## コアエンティティとデータソース

| エンティティ       | ソース                        | 検証・構築箇所                                          | 主な出力ページ                                                  |
| :----------------- | :---------------------------- | :------------------------------------------------------ | :-------------------------------------------------------------- |
| `Project`          | microCMS `projects`           | `src/lib/schema.server.ts`, `src/lib/cms.server.ts`     | `/#projects`, `/projects/[slug]/`, `/en/projects/[slug]/`, `/og/projects/[slug].png`    |
| `Library`          | microCMS `libraries`          | `src/lib/schema.server.ts`, `src/lib/cms.server.ts`     | `/#libraries`, `/docs/`, `/docs/[slug]/`, `/en/docs/`, `/en/docs/[slug]/`, `/og/docs/[slug].png` |
| `Article`          | 外部記事リポジトリ            | `scripts/source-index.ts`, `src/lib/articles.server.ts` | `/#writing`, `/articles/`                                       |
| `ArticleDocument`  | `Article` + 変換済み本文      | `scripts/articles.ts`, `.generated/articles.json`       | `/articles/[slug]/`, `/og/articles/[slug].png`                  |
| `ReactionSnapshot` | Zenn / Qiita API + キャッシュ | `scripts/reactions.ts`, `public/reactions.json`         | `Reactions.tsx`（記事一覧・記事詳細）                           |
| `SearchItem`       | 全 3 エンティティの射影       | `src/pages/search.json.ts`                              | `src/components/Search.tsx`（`/search.json`）                   |

## エンティティ相関と整合性制約

- **`Project` → `Library`（任意 1:1 参照）**:
  - `project.librarySlug` は `libraries` の実在する `slug` を指さなければならない（`src/lib/cms.server.ts` で存在検証し、欠損時はビルド失敗）。
  - `project` は `url` または `librarySlug` のいずれかが必須（`projectSchema.refine`）。
  - `project.repoUrl` 未設定時は紐づく `linkedLib.repoUrl` を継承する。
  - `project.tags` が空かつ `linkedLib` がある場合は `[linkedLib.category, 'TypeScript', 'CLI']` を補完する。
- **`featured` の一意性**: `projects` 全体で `featured === true` は最大 1 件まで（2 件以上でビルド失敗）。
- **slug の一意性と自動導出**:
  - `Library`: `slug` 未設定時は `name` からスコープ（`@scope/`）を除去してケバブケース化（`deriveLibrarySlug`）。全件一意。
  - `Project`: `projectSlug()` は `project.slug` → `project.librarySlug` → `name` 前半のケバブケース → `project.id` の順で解決。全件一意。
  - `Article`: ファイル名 stem の `_` を `-` 化した値を既定とし、`site/overrides.json` の `id` / `slug` で上書き可能。`id`・`slug`・`file` のそれぞれで重複禁止。

## フィールド正規化・状態判定ルール

- **`Library` の自動補完（`librarySchema.transform`）**:
  - `command` 未設定 → `npm install <name>`
  - `repoUrl` 未設定 → `https://github.com/luthpg/<slug>`
  - `npmUrl` 未設定 → `undefined`（未設定時は UI で配布先リンクを非表示。設定時は `npmjs.org` を `www.npmjs.com` へ正規化し、`src/lib/content.ts` の `getLibraryRegistryLink()` でドメインに応じたラベル（`npm` / `skills.sh` / `Marketplace` / ホスト名）を解決）
- **`Project.visual`（12 種列挙）**: `poohma`, `webapp`, `browser`, `mobile`, `chat`, `api`, `terminal`, `code`, `dashboard`, `automation`, `extension`, `security`。microCMS は単一セレクトでも配列で返すため、`projectSchema` で単体・1 要素配列の両方を受理し文字列へ正規化する。
- **`Project.markdown` / `markdownEn` の下書き除外**: `src/lib/content.ts` の `getValidProjectMarkdown()` は 120 文字未満かつ `記載予定|準備中|執筆中|TODO|TBD|WIP` を含む本文を無効（未設定扱い）とみなす。
- **多言語（英語）フィールドと公開判定（`Project` / `Library`）**:
  - microCMS の `projects` / `libraries` に任意フィールド `categoryEn`・`descriptionEn`・`markdownEn`・`translationHash`・`translationStatus`（`auto` / `locked`、配列返却を単一値へ正規化）を同居させる。
  - `hasEnglishLibrary()` は `descriptionEn` と `markdownEn` の両方がある場合のみ `/en/docs/[slug]/` および `/en/docs/[slug].md` を生成する。
  - `hasEnglishProject()` は `descriptionEn` があり、かつ日本語本文 `markdown` が存在する場合は `markdownEn` も有効な場合のみ `/en/projects/[slug]/` および `/en/projects/[slug].md` を生成する。
  - 未翻訳のアイテムは英語一覧上で日本語ページへフォールバックリンクし、`hreflang` は 1:1 対応ページが存在する場合のみ出力する。
- **`Article` の公開判定（`scripts/source-index.ts`）**:
  1. `override.published ?? meta.published` が `false` なら除外。
  2. `publishedAt`（`override.publishedAt` 優先、次点で Zenn の `published_at` を `+09:00` 解釈）が未来日時（`> now`）なら除外。
  3. `updatedAt` がある場合は `updatedAt >= publishedAt` を必須とする。
  4. `qiita` は `override.qiitaFile !== null` かつ `private === false` かつ 20 桁 16 進 `id` を持つ場合のみ紐づけ（重複 `id` はエラー）。
- **タグ正規化・関連スコア（`src/lib/content.ts`）**:
  - `normalizeTags()` はイベントタグ（`fes2025`, `contest2024`, 年号先頭等）を既定で除外し、`TAG_ALIASES`（例: `googleappsscript` → `GAS`）で表記統一する。
  - `findRelatedArticles()` は名称・slug 一致（+10 点）と共通タグ（+2 点）で 4 点以上を最大 3 件抽出する。
- **日時表示**: `formatDate()` は `Asia/Tokyo` 基準でロケール別表示（`ja`: `YYYY/MM/DD`、`en`: `MMM D, YYYY`）し、`<time dateTime={...}>` を併用する。
