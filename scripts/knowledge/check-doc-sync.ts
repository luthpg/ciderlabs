import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';

type SyncLevel = 'REQUIRED' | 'RECOMMENDED' | 'CHECK_IF_SPEC_CHANGED';

interface DocSyncRule {
  name: string;
  patterns: readonly RegExp[];
  level: SyncLevel;
  docs: readonly string[];
  description: string;
}

const RULES: readonly DocSyncRule[] = [
  {
    name: 'microCMS スキーマ・型生成設定',
    patterns: [
      /^microcms\/.+\.schema\.json$/,
      /^microcms-typegen\.config\.ts$/,
    ],
    level: 'REQUIRED',
    docs: ['.ai/domain.md'],
    description:
      'microCMS API スキーマ・型生成設定を変更した場合は .ai/domain.md（および必要に応じて README.md）を更新してください',
  },
  {
    name: 'CMS・スキーマ実装',
    patterns: [
      /^src\/microcms-types\.ts$/,
      /^src\/lib\/schema\.server\.ts$/,
      /^src\/lib\/cms\.server\.ts$/,
    ],
    level: 'RECOMMENDED',
    docs: [
      '.ai/domain.md',
      '.ai/architecture.md',
      '.ai/pitfalls/cms-and-content-pipeline.md',
      'README.md',
    ],
    description:
      'CMS 取得・Zod スキーマ・自動生成型の変更内容を確認し、関連ドキュメントを同期してください',
  },
  {
    name: '記事同期・Markdown・OGP パイプライン',
    patterns: [
      /^scripts\/(?:prepare|source-index|articles|reactions)\.ts$/,
      /^src\/lib\/(?:articles|markdown)\.server\.ts$/,
      /^src\/lib\/og\.server\.tsx$/,
    ],
    level: 'RECOMMENDED',
    docs: [
      '.ai/architecture.md',
      '.ai/invariants.md',
      '.ai/pitfalls/cms-and-content-pipeline.md',
    ],
    description:
      '記事同期・リアクション取得・Markdown 変換・OGP 生成の仕様変更時は関連ドキュメントを更新してください',
  },
  {
    name: 'デザイン・レイアウト・PWA・クライアント JS',
    patterns: [
      /^src\/styles\/.+\.css$/,
      /^src\/layouts\/Base\.astro$/,
      /^src\/scripts\/.+\.ts$/,
      /^public\/(?:sw\.js|manifest\.webmanifest|_headers)$/,
    ],
    level: 'CHECK_IF_SPEC_CHANGED',
    docs: [
      '.docs/design.md',
      '.ai/patterns.md',
      '.ai/pitfalls/astro-ui-and-pwa.md',
    ],
    description:
      'デザイン規約・ダークモード・PWA キャッシュ戦略・クライアント制御の仕様が変わった場合は同期してください',
  },
  {
    name: 'サイト設定・ルーティング・ホスティング',
    patterns: [
      /^astro\.config\.mjs$/,
      /^wrangler\.jsonc$/,
      /^src\/config\/site\.ts$/,
      /^src\/pages\/.+$/,
    ],
    level: 'CHECK_IF_SPEC_CHANGED',
    docs: ['.ai/architecture.md', 'README.md'],
    description:
      'ページ構成・URL ルーティング・ホスティング設定の変更時は構成ドキュメントを確認してください',
  },
  {
    name: 'CI・ビルド設定・ルートスクリプト',
    patterns: [
      /^\.github\/workflows\/.+\.ya?ml$/,
      /^package\.json$/,
      /^biome\.json$/,
      /^tsconfig\.json$/,
    ],
    level: 'RECOMMENDED',
    docs: [
      'AGENTS.md',
      '.ai/testing.md',
      '.ai/pitfalls/workflow-ci.md',
      'README.md',
    ],
    description:
      'CI ワークフロー・npm スクリプト・Linter/TypeScript 設定の変更時はコマンド一覧と手順書を同期してください',
  },
  {
    name: 'ナレッジ基盤本体',
    patterns: [
      /^AGENTS\.md$/,
      /^\.ai\/.+$/,
      /^\.agents\/skills\/.+$/,
      /^scripts\/knowledge\/.+$/,
    ],
    level: 'CHECK_IF_SPEC_CHANGED',
    docs: [
      '.ai/README.md',
      '.ai/workflows/context-selection.md',
      '.ai/pitfalls.md',
    ],
    description:
      'ナレッジ構造・Pitfalls ドメイン・検証ルールを変更した場合は索引と読み込みガイドを確認してください',
  },
];

interface CliOptions {
  base?: string;
  ci: boolean;
}

function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = { ci: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--ci') {
      options.ci = true;
    } else if (arg === '--base') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        console.error('[check:doc-sync] --base には参照名を指定してください');
        process.exit(1);
      }
      options.base = next;
      i += 1;
    } else if (arg?.startsWith('--base=')) {
      const value = arg.slice('--base='.length).trim();
      if (!value) {
        console.error('[check:doc-sync] --base には参照名を指定してください');
        process.exit(1);
      }
      options.base = value;
    } else if (arg === '--') {
      // pnpm run script -- ... separator
    } else {
      console.error(`[check:doc-sync] 不明な引数です: ${arg ?? ''}`);
      process.exit(1);
    }
  }

  return options;
}

function runGit(args: readonly string[]): string {
  return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd: process.cwd(),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function resolveDefaultBase(): string | undefined {
  for (const candidate of ['origin/main', 'main']) {
    try {
      runGit(['rev-parse', '--verify', candidate]);
      return candidate;
    } catch {
      // try next candidate
    }
  }
  return undefined;
}

function normalizeGitPath(rawPath: string): string {
  const trimmed = rawPath.trim().replace(/^"(.*)"$/, '$1');
  return trimmed.replace(/\\/g, '/').replace(/^\.\//, '');
}

function collectChangedFiles(options: CliOptions): {
  files: Set<string>;
  resolvedBase?: string;
} {
  const files = new Set<string>();
  const baseRef = options.base ?? resolveDefaultBase();

  if (baseRef) {
    try {
      const diffOutput = runGit([
        'diff',
        '--name-only',
        '--no-renames',
        `${baseRef}...HEAD`,
      ]);
      for (const line of diffOutput.split(/\r?\n/)) {
        const normalized = normalizeGitPath(line);
        if (normalized) files.add(normalized);
      }
    } catch (error) {
      if (options.ci) {
        const detail = error instanceof Error ? error.message : String(error);
        console.error(
          `[check:doc-sync] ベース参照 "${baseRef}" との差分取得に失敗しました（actions/checkout に fetch-depth: 0 が設定されているか確認してください）:\n${detail}`,
        );
        process.exit(1);
      }
      console.warn(
        `[check:doc-sync] 警告: ベース参照 "${baseRef}" との差分取得をスキップし、作業ツリーの差分のみ検証します`,
      );
    }
  } else if (options.ci) {
    console.error(
      '[check:doc-sync] CI モードでは比較ベース参照（--base <ref>）が必要です',
    );
    process.exit(1);
  }

  const statusOutput = runGit(['status', '--porcelain', '-uall']);
  for (const line of statusOutput.split(/\r?\n/)) {
    if (line.length < 4) continue;
    const entry = line.slice(3);
    if (entry.includes(' -> ')) {
      const [fromPath, toPath] = entry.split(' -> ');
      if (fromPath) files.add(normalizeGitPath(fromPath));
      if (toPath) files.add(normalizeGitPath(toPath));
    } else {
      const normalized = normalizeGitPath(entry);
      if (normalized) files.add(normalized);
    }
  }

  return { files, resolvedBase: baseRef };
}

function isExistingFile(relativePath: string): boolean {
  const absPath = path.resolve(process.cwd(), relativePath);
  if (!existsSync(absPath)) return false;
  try {
    return statSync(absPath).isFile();
  } catch {
    return false;
  }
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const { files: changedFiles, resolvedBase } = collectChangedFiles(options);

  if (changedFiles.size === 0) {
    console.log(
      `[check:doc-sync] 変更ファイルなし（base: ${resolvedBase ?? 'working-tree'}）`,
    );
    return;
  }

  const changedList = [...changedFiles].sort();
  let requiredFailures = 0;
  let matchedRuleCount = 0;

  console.log(
    `[check:doc-sync] 対象ファイル ${changedList.length} 件（base: ${resolvedBase ?? 'working-tree'}, mode: ${options.ci ? 'ci' : 'local'}）`,
  );

  for (const rule of RULES) {
    const matchedFiles = changedList.filter((file) =>
      rule.patterns.some((pattern) => pattern.test(file)),
    );

    if (matchedFiles.length === 0) continue;
    matchedRuleCount += 1;

    const syncedDocs = rule.docs.filter(
      (doc) => changedFiles.has(doc) && isExistingFile(doc),
    );
    const missingDocs = rule.docs.filter(
      (doc) => !changedFiles.has(doc) || !isExistingFile(doc),
    );

    console.log(`\n[${rule.level}] ${rule.name}`);
    console.log(`  説明: ${rule.description}`);
    console.log(
      `  変更検知 (${matchedFiles.length} 件): ${matchedFiles.slice(0, 5).join(', ')}${matchedFiles.length > 5 ? ` 他 ${matchedFiles.length - 5} 件` : ''}`,
    );

    if (syncedDocs.length > 0) {
      console.log(`  同期済み: ${syncedDocs.join(', ')}`);
    }

    if (missingDocs.length > 0) {
      console.log(`  未更新: ${missingDocs.join(', ')}`);
      if (rule.level === 'REQUIRED') {
        requiredFailures += missingDocs.length;
      }
    }
  }

  if (matchedRuleCount === 0) {
    console.log('[check:doc-sync] 監視ルールに該当する変更はありませんでした');
  }

  if (options.ci && requiredFailures > 0) {
    console.error(
      `\n[check:doc-sync] REQUIRED レベルの未更新ドキュメントが ${requiredFailures} 件あります。同期後に再実行してください。`,
    );
    process.exit(1);
  }

  console.log('\n[check:doc-sync] 完了');
}

main();
