import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import { z } from 'zod';
import { cleanExcerpt, normalizeTags } from '../src/lib/content.ts';
import {
  renderMarkdown,
  sanitizeMarkdownForCopy,
} from '../src/lib/markdown.server.ts';
import type { ArticleDocument } from '../src/lib/schema.server.ts';
import {
  buildSourceIndex,
  readMarkdown,
  resolveInside,
} from './source-index.ts';

const frontmatterSchema = z.object({
  title: z.string().trim().min(1),
  topics: z.array(z.string()).optional(),
  tags: z
    .array(
      z.union([
        z.string(),
        z
          .object({
            name: z.string(),
          })
          .transform((tag) => tag.name),
      ]),
    )
    .optional(),
});

const enFrontmatterSchema = z.object({
  title: z.string().trim().min(1),
  description: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
});

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function extractExcerptFromHtml(
  $: ReturnType<typeof load>,
  fallbackTitle: string,
): string {
  const parts: string[] = [];

  for (const paragraph of $.root().children('p').toArray()) {
    const node = $(paragraph).clone();
    node
      .find('img, iframe, script, style, sup, a.embed-fallback-link')
      .remove();
    const text = node.text().replace(/\s+/g, ' ').trim();
    if (!text) continue;
    parts.push(text);
    if (parts.join(' ').length >= 160) break;
  }

  return cleanExcerpt(parts.join(' ') || fallbackTitle, 160);
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveMappedUrl(
  rawUrl: string,
  resolvedUrls: ReadonlyMap<string, string>,
): string {
  const direct = resolvedUrls.get(rawUrl);
  if (direct !== undefined) return direct;
  const decoded = safeDecodeURIComponent(rawUrl);
  return resolvedUrls.get(decoded) ?? rawUrl;
}

function isEscaped(text: string, index: number): boolean {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i -= 1) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

function isBlankLineAt(text: string, index: number): boolean {
  if (text[index] !== '\n') return false;
  let next = index + 1;
  while (next < text.length && (text[next] === ' ' || text[next] === '\t')) {
    next += 1;
  }
  return text[next] === '\n';
}

function splitInlineCode(segment: string): { isCode: boolean; text: string }[] {
  const result: { isCode: boolean; text: string }[] = [];
  let cursor = 0;
  let plainStart = 0;

  while (cursor < segment.length) {
    if (segment[cursor] !== '`' || isEscaped(segment, cursor)) {
      cursor += 1;
      continue;
    }

    let tickEnd = cursor;
    while (tickEnd < segment.length && segment[tickEnd] === '`') {
      tickEnd += 1;
    }
    const tickLen = tickEnd - cursor;

    let search = tickEnd;
    let closeEnd = -1;
    while (search < segment.length) {
      if (isBlankLineAt(segment, search)) {
        break;
      }
      if (segment[search] !== '`') {
        search += 1;
        continue;
      }
      let runEnd = search;
      while (runEnd < segment.length && segment[runEnd] === '`') {
        runEnd += 1;
      }
      if (runEnd - search === tickLen) {
        closeEnd = runEnd;
        break;
      }
      search = runEnd;
    }

    if (closeEnd !== -1) {
      if (cursor > plainStart) {
        result.push({ isCode: false, text: segment.slice(plainStart, cursor) });
      }
      result.push({ isCode: true, text: segment.slice(cursor, closeEnd) });
      cursor = closeEnd;
      plainStart = closeEnd;
    } else {
      cursor = tickEnd;
    }
  }

  if (plainStart < segment.length) {
    result.push({ isCode: false, text: segment.slice(plainStart) });
  }

  return result;
}

function rewriteSegmentUrls(
  segment: string,
  resolvedUrls: ReadonlyMap<string, string>,
): string {
  return splitInlineCode(segment)
    .map(({ isCode, text }) => {
      if (isCode) return text;

      return text
        .replace(
          /(!?\[[^\]]*\]\([ \t]*)(<[^>\n]+>|(?:\([^)\s\n]*\)|[^\s()\n])+)([^)\n]*\))/g,
          (match, prefix: string, target: string, suffix: string) => {
            const isAngle = target.startsWith('<') && target.endsWith('>');
            const inner = isAngle ? target.slice(1, -1) : target;
            const replaced = resolveMappedUrl(inner, resolvedUrls);
            if (replaced === inner) return match;
            return `${prefix}${isAngle ? `<${replaced}>` : replaced}${suffix}`;
          },
        )
        .replace(
          /^((?:[ \t]*>)*[ \t]*\[[^\]]+\]:[ \t]*(?:\n(?:[ \t]*>)*[ \t]*)?)(<[^>\n]+>|\S+)/gm,
          (match, prefix: string, target: string) => {
            const isAngle = target.startsWith('<') && target.endsWith('>');
            const inner = isAngle ? target.slice(1, -1) : target;
            const replaced = resolveMappedUrl(inner, resolvedUrls);
            if (replaced === inner) return match;
            return `${prefix}${isAngle ? `<${replaced}>` : replaced}`;
          },
        )
        .replace(
          /(<(?:img|a)\b[^>]*?\b(?:src|href)=)(["'])([^"']+)\2/gi,
          (match, prefix: string, quote: string, target: string) => {
            const replaced = resolveMappedUrl(target, resolvedUrls);
            if (replaced === target) return match;
            return `${prefix}${quote}${replaced}${quote}`;
          },
        );
    })
    .join('');
}

function countBlockquoteDepth(line: string): number {
  const prefix = /^[ \t>]*/.exec(line)?.[0] ?? '';
  let count = 0;
  for (const ch of prefix) {
    if (ch === '>') count += 1;
  }
  return count;
}

function rewriteMarkdownUrls(
  rawMarkdown: string,
  resolvedUrls: ReadonlyMap<string, string>,
): string {
  if (resolvedUrls.size === 0) return rawMarkdown;

  const lines = rawMarkdown.replace(/\r\n?/g, '\n').split('\n');
  const chunks: { isCode: boolean; text: string }[] = [];
  let buffer: string[] = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let fenceQuoteDepth = 0;

  for (const line of lines) {
    if (!inFence) {
      const openMatch = /^([ \t>]*)(`{3,}|~{3,})/.exec(line);
      if (openMatch?.[2]) {
        if (buffer.length > 0) {
          chunks.push({ isCode: false, text: buffer.join('\n') });
          buffer = [];
        }
        inFence = true;
        fenceChar = openMatch[2][0] ?? '`';
        fenceLen = openMatch[2].length;
        fenceQuoteDepth = countBlockquoteDepth(line);
        buffer.push(line);
      } else {
        buffer.push(line);
      }
    } else {
      if (fenceQuoteDepth > 0 && countBlockquoteDepth(line) < fenceQuoteDepth) {
        chunks.push({ isCode: true, text: buffer.join('\n') });
        buffer = [line];
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
        fenceQuoteDepth = 0;
        continue;
      }

      buffer.push(line);
      const closeRegex = new RegExp(
        `^[ \\t>]*\\${fenceChar}{${fenceLen},}[ \\t]*$`,
      );
      if (closeRegex.test(line)) {
        chunks.push({ isCode: true, text: buffer.join('\n') });
        buffer = [];
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
        fenceQuoteDepth = 0;
      }
    }
  }

  if (buffer.length > 0) {
    chunks.push({ isCode: inFence, text: buffer.join('\n') });
  }

  return chunks
    .map((chunk) =>
      chunk.isCode ? chunk.text : rewriteSegmentUrls(chunk.text, resolvedUrls),
    )
    .join('\n');
}

async function renderAndResolveArticle(params: {
  body: string;
  title: string;
  source: string;
  root: string;
  withinRoot: (candidate: string) => Promise<string>;
  linkMap: ReadonlyMap<string, string>;
  locale: 'ja' | 'en';
}) {
  const { body, title, source, root, withinRoot, linkMap, locale } = params;
  const rendered = await renderMarkdown(body, { locale });
  const $ = load(rendered.html, {}, false);
  const resolvedUrls = new Map<string, string>();
  const recordResolvedUrl = (rawUrl: string, resolved: string) => {
    resolvedUrls.set(rawUrl, resolved);
    const decoded = safeDecodeURIComponent(rawUrl);
    if (decoded !== rawUrl && !resolvedUrls.has(decoded)) {
      resolvedUrls.set(decoded, resolved);
    }
  };

  for (const element of $('img[src], a[href]').toArray()) {
    const node = $(element);
    const isImage = element.tagName === 'img';
    const attribute = isImage ? 'src' : 'href';
    const rawUrl = node.attr(attribute);
    if (!rawUrl) {
      continue;
    }

    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(rawUrl)) {
      continue;
    }

    const match = rawUrl.match(/^([^?#]+)(.*)$/);

    if (!match) {
      continue;
    }

    const pathname = decodeURIComponent(match[1]);
    const extension = path.extname(pathname).toLowerCase();
    const isMarkdown = extension === '.md';

    const isAsset = [
      '.png',
      '.jpg',
      '.jpeg',
      '.webp',
      '.gif',
      '.avif',
      '.svg',
      '.pdf',
    ].includes(extension);

    if (!isImage && !isMarkdown && !isAsset) {
      continue;
    }

    const local = await withinRoot(
      pathname.startsWith('/')
        ? path.resolve(root, `.${pathname}`)
        : path.resolve(path.dirname(source), pathname),
    );

    if (isMarkdown) {
      const href = linkMap.get(local);

      if (!href) {
        throw new Error(`未公開記事へのリンクがあります: ${rawUrl}`);
      }

      const resolved = href + match[2];
      node.attr(attribute, resolved);
      recordResolvedUrl(rawUrl, resolved);
      continue;
    }

    if (!isAsset) {
      throw new Error(`未対応の画像形式です: ${rawUrl}`);
    }

    const bytes = await readFile(local);
    const filename =
      createHash('sha256').update(bytes).digest('hex') + extension;

    await writeFile(path.join('public/article-assets', filename), bytes);

    const resolved = `/article-assets/${filename}${match[2]}`;
    node.attr(attribute, resolved);
    recordResolvedUrl(rawUrl, resolved);
  }

  return {
    $,
    html: $.html(),
    markdown: sanitizeMarkdownForCopy(rewriteMarkdownUrls(body, resolvedUrls), {
      title,
    }),
    headings: rendered.headings,
    hasEmbeds: rendered.hasEmbeds,
    hasMath: rendered.hasMath,
  };
}

export async function buildArticles(
  contentDirectory: string,
): Promise<ArticleDocument[]> {
  const root = await realpath(contentDirectory);
  const withinRoot = (candidate: string) => resolveInside(root, candidate);

  const published = await buildSourceIndex(root);
  const files = new Map<string, string>();
  const enSources = new Map<
    string,
    { meta: z.infer<typeof enFrontmatterSchema>; body: string }
  >();
  const enLinkMap = new Map<string, string>();

  for (const article of published) {
    const file = await withinRoot(path.resolve(root, article.file));

    if (!file.endsWith('.md')) {
      throw new Error('Markdownファイルを指定してください');
    }

    files.set(file, `/articles/${article.slug}/`);

    const stem = path.basename(article.file, '.md');
    const enCandidate = path.resolve(root, 'translations', 'en', `${stem}.md`);
    try {
      const enFile = await withinRoot(enCandidate);
      const enMarkdown = await readMarkdown(enFile);
      const enMeta = enFrontmatterSchema.parse(enMarkdown.meta);
      if (enMarkdown.body.trim().length > 0) {
        enSources.set(article.id, { meta: enMeta, body: enMarkdown.body });
        enLinkMap.set(file, `/en/articles/${article.slug}/`);
      } else {
        enLinkMap.set(file, `/articles/${article.slug}/`);
      }
    } catch (error) {
      if (!isMissingFile(error)) {
        throw error;
      }
      enLinkMap.set(file, `/articles/${article.slug}/`);
    }
  }

  await mkdir('public/article-assets', {
    recursive: true,
  });

  const output: ArticleDocument[] = [];

  for (const article of published) {
    const source = await withinRoot(path.resolve(root, article.file));

    const markdown = await readMarkdown(source);
    const meta = frontmatterSchema.parse(markdown.meta);
    const jaRendered = await renderAndResolveArticle({
      body: markdown.body,
      title: meta.title,
      source,
      root,
      withinRoot,
      linkMap: files,
      locale: 'ja',
    });

    const enSource = enSources.get(article.id);
    let enFields:
      | Pick<
          ArticleDocument,
          | 'titleEn'
          | 'descriptionEn'
          | 'markdownEn'
          | 'htmlEn'
          | 'headingsEn'
          | 'hasEmbedsEn'
          | 'hasMathEn'
        >
      | undefined;

    if (enSource) {
      const enRendered = await renderAndResolveArticle({
        body: enSource.body,
        title: enSource.meta.title,
        source,
        root,
        withinRoot,
        linkMap: enLinkMap,
        locale: 'en',
      });
      if (enRendered.html.trim() && enRendered.markdown.trim()) {
        enFields = {
          titleEn: enSource.meta.title,
          descriptionEn:
            enSource.meta.description ??
            extractExcerptFromHtml(enRendered.$, enSource.meta.title),
          markdownEn: enRendered.markdown,
          htmlEn: enRendered.html,
          headingsEn: enRendered.headings,
          hasEmbedsEn: enRendered.hasEmbeds,
          hasMathEn: enRendered.hasMath,
        };
      }
    }

    output.push({
      id: article.id,
      slug: article.slug,
      title: meta.title,
      description: article.description,
      url: `/articles/${article.slug}/`,
      tags: normalizeTags(meta.topics ?? meta.tags ?? [], {
        includeEventTags: false,
      }),
      date: article.publishedAt,
      updatedAt: article.updatedAt,
      zennUrl: article.zenn
        ? 'https://zenn.dev/' +
          article.zenn.user +
          '/articles/' +
          article.zenn.slug
        : undefined,
      qiitaUrl: article.qiita
        ? 'https://qiita.com/' +
          article.qiita.user +
          '/items/' +
          article.qiita.id
        : undefined,
      reactions: {},
      markdown: jaRendered.markdown,
      html: jaRendered.html,
      headings: jaRendered.headings,
      hasEmbeds: jaRendered.hasEmbeds,
      hasMath: jaRendered.hasMath,
      ...enFields,
    });
  }

  return output.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
