import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

interface BrokenReference {
  file: string;
  line: number;
  raw: string;
  resolved: string;
  reason: string;
}

const ROOT_DIR = process.cwd();

const ROOT_FILES_TO_SCAN = ['AGENTS.md', 'GEMINI.md', 'CLAUDE.md'] as const;
const DIRS_TO_SCAN = ['.ai', '.agents/skills'] as const;

const KNOWN_ROOT_PREFIXES = [
  '.ai/',
  '.agents/',
  '.docs/',
  '.github/',
  'microcms/',
  'public/',
  'scripts/',
  'src/',
] as const;

const KNOWN_ROOT_FILES = new Set<string>([
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'README.md',
  'astro.config.mjs',
  'biome.json',
  'microcms-typegen.config.ts',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.json',
  'wrangler.jsonc',
  '.gitignore',
]);

const ignoreCache = new Map<string, boolean>();

function toPosix(filePath: string): string {
  return filePath.split(path.sep).join('/');
}

function runGitCheckIgnore(candidate: string): boolean {
  try {
    execFileSync('git', ['check-ignore', '--quiet', '--', candidate], {
      cwd: ROOT_DIR,
      stdio: 'ignore',
    });
    return true;
  } catch (error) {
    const status =
      typeof error === 'object' && error !== null && 'status' in error
        ? (error as { status?: number }).status
        : undefined;
    // exit code 1 means not ignored; any other error falls back to false
    return status === 0;
  }
}

function isGitIgnored(relativePath: string): boolean {
  const normalized = toPosix(relativePath)
    .replace(/^\.\//, '')
    .replace(/\/+$/, '');
  if (!normalized) return false;

  const cached = ignoreCache.get(normalized);
  if (cached !== undefined) return cached;

  const ignored =
    runGitCheckIgnore(normalized) ||
    (!existsSync(path.resolve(ROOT_DIR, normalized)) &&
      runGitCheckIgnore(`${normalized}/__probe__`));

  ignoreCache.set(normalized, ignored);
  return ignored;
}

function collectMarkdownFiles(dirRelative: string, results: string[]): void {
  const absDir = path.resolve(ROOT_DIR, dirRelative);
  if (!existsSync(absDir) || isGitIgnored(dirRelative)) {
    return;
  }

  for (const entry of readdirSync(absDir, { withFileTypes: true })) {
    const entryRelative = toPosix(path.join(dirRelative, entry.name));
    if (isGitIgnored(entryRelative)) {
      continue;
    }

    if (entry.isDirectory()) {
      collectMarkdownFiles(entryRelative, results);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(entryRelative);
    }
  }
}

function isPlaceholderOrExternal(candidate: string): boolean {
  if (!candidate) return true;
  if (/^(?:https?:|mailto:|#)/i.test(candidate)) return true;
  if (
    candidate.includes('*') ||
    candidate.includes('<') ||
    candidate.includes('>') ||
    candidate.includes('...') ||
    candidate.includes('${') ||
    candidate.includes('{') ||
    candidate.includes('}')
  ) {
    return true;
  }
  return false;
}

function stripLocationAndPunctuation(raw: string): string {
  let cleaned = raw.trim();
  const hashIndex = cleaned.indexOf('#');
  if (hashIndex !== -1) {
    cleaned = cleaned.slice(0, hashIndex);
  }
  const queryIndex = cleaned.indexOf('?');
  if (queryIndex !== -1) {
    cleaned = cleaned.slice(0, queryIndex);
  }
  // Remove trailing :line or :line-line or :line:col
  cleaned = cleaned.replace(/:\d+(?:[:-]\d+)*$/, '');
  // Remove trailing sentence punctuation
  cleaned = cleaned.replace(/[.,;:)\]]+$/, '');
  return cleaned;
}

function looksLikeRepoPath(candidate: string): boolean {
  if (/\s/.test(candidate)) return false;
  const withoutDotSlash = candidate.replace(/^\.\//, '');
  if (KNOWN_ROOT_FILES.has(withoutDotSlash)) return true;
  return KNOWN_ROOT_PREFIXES.some((prefix) =>
    withoutDotSlash.startsWith(prefix),
  );
}

function resolveCandidate(
  sourceFileRelative: string,
  cleanedTarget: string,
  fromMarkdownLink: boolean,
): string {
  if (fromMarkdownLink) {
    if (cleanedTarget.startsWith('./') || cleanedTarget.startsWith('../')) {
      return path.resolve(
        ROOT_DIR,
        path.dirname(sourceFileRelative),
        cleanedTarget,
      );
    }
    const fromSource = path.resolve(
      ROOT_DIR,
      path.dirname(sourceFileRelative),
      cleanedTarget,
    );
    if (existsSync(fromSource)) {
      return fromSource;
    }
  }
  return path.resolve(ROOT_DIR, cleanedTarget.replace(/^\.\//, ''));
}

function checkFile(
  fileRelative: string,
  broken: BrokenReference[],
): { checkedRefs: number } {
  const absPath = path.resolve(ROOT_DIR, fileRelative);
  const content = readFileSync(absPath, 'utf8');
  const lines = content.split(/\r?\n/);

  let inFence = false;
  let fenceMarker = '';
  let checkedRefs = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const lineNumber = i + 1;

    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fenceMatch?.[1]) {
      const markerChar = fenceMatch[1][0] ?? '`';
      if (!inFence) {
        inFence = true;
        fenceMarker = markerChar;
      } else if (fenceMarker === markerChar) {
        inFence = false;
        fenceMarker = '';
      }
      continue;
    }

    if (inFence) {
      continue;
    }

    // 1. Markdown links: [text](target)
    const mdLinkRegex = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
    for (const match of line.matchAll(mdLinkRegex)) {
      const rawTarget = (match[1] ?? '').trim();
      if (!rawTarget) continue;

      if (/^file:\/\//i.test(rawTarget)) {
        broken.push({
          file: fileRelative,
          line: lineNumber,
          raw: rawTarget,
          resolved: rawTarget,
          reason: 'file:/// 絶対パスリンクは禁止されています',
        });
        checkedRefs += 1;
        continue;
      }

      if (rawTarget.startsWith('/') || isPlaceholderOrExternal(rawTarget)) {
        continue;
      }

      const cleaned = stripLocationAndPunctuation(rawTarget);
      if (!cleaned || isPlaceholderOrExternal(cleaned)) continue;

      checkedRefs += 1;
      const resolvedAbs = resolveCandidate(fileRelative, cleaned, true);
      const resolvedRel = toPosix(path.relative(ROOT_DIR, resolvedAbs));

      if (resolvedRel.startsWith('..') || path.isAbsolute(resolvedRel)) {
        broken.push({
          file: fileRelative,
          line: lineNumber,
          raw: rawTarget,
          resolved: resolvedRel,
          reason: 'リポジトリ外のパスを参照しています',
        });
        continue;
      }

      if (!existsSync(resolvedAbs) && !isGitIgnored(resolvedRel)) {
        broken.push({
          file: fileRelative,
          line: lineNumber,
          raw: rawTarget,
          resolved: resolvedRel,
          reason: '参照先ファイル/ディレクトリが存在しません',
        });
      }
    }

    // 2. Inline code spans: `path/to/file`
    const inlineCodeRegex = /`([^`\n]+)`/g;
    for (const match of line.matchAll(inlineCodeRegex)) {
      const rawCode = (match[1] ?? '').trim();
      if (!rawCode || isPlaceholderOrExternal(rawCode)) continue;

      if (/^file:\/\/\/.+$/i.test(rawCode)) {
        broken.push({
          file: fileRelative,
          line: lineNumber,
          raw: rawCode,
          resolved: rawCode,
          reason: 'file:/// 絶対パスは禁止されています',
        });
        checkedRefs += 1;
        continue;
      }

      const cleaned = stripLocationAndPunctuation(rawCode);
      if (!cleaned || !looksLikeRepoPath(cleaned)) continue;

      checkedRefs += 1;
      const resolvedAbs = resolveCandidate(fileRelative, cleaned, false);
      const resolvedRel = toPosix(path.relative(ROOT_DIR, resolvedAbs));

      if (!existsSync(resolvedAbs) && !isGitIgnored(resolvedRel)) {
        broken.push({
          file: fileRelative,
          line: lineNumber,
          raw: rawCode,
          resolved: resolvedRel,
          reason: '参照先ファイル/ディレクトリが存在しません',
        });
      }
    }
  }

  return { checkedRefs };
}

function main(): void {
  const targetFiles: string[] = [];

  for (const rootFile of ROOT_FILES_TO_SCAN) {
    if (
      existsSync(path.resolve(ROOT_DIR, rootFile)) &&
      !isGitIgnored(rootFile)
    ) {
      targetFiles.push(rootFile);
    }
  }

  for (const dir of DIRS_TO_SCAN) {
    collectMarkdownFiles(dir, targetFiles);
  }

  targetFiles.sort();

  if (targetFiles.length === 0) {
    console.error('[check:knowledge] 検証対象ファイルが 0 件でした');
    process.exit(1);
  }

  const broken: BrokenReference[] = [];
  let totalRefs = 0;

  for (const file of targetFiles) {
    const { checkedRefs } = checkFile(file, broken);
    totalRefs += checkedRefs;
  }

  if (broken.length > 0) {
    console.error(
      `[check:knowledge] 参照エラーが ${broken.length} 件見つかりました:`,
    );
    for (const item of broken) {
      console.error(
        `  - ${item.file}:${item.line} -> ${item.raw} (${item.resolved}): ${item.reason}`,
      );
    }
    process.exit(1);
  }

  console.log(
    `[check:knowledge] OK (${targetFiles.length} files, ${totalRefs} refs verified, 0 broken)`,
  );
}

main();
