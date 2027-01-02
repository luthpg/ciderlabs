export type {
  Article,
  ArticleDocument,
  Library,
  Project,
  Reaction,
  ReactionSnapshot,
  Reactions,
  SearchItem,
  SiteContent,
} from './schema.server';

import type { Locale } from '../i18n/ui';
import type { Article, Library, Project } from './schema.server';

export type { Locale };

export const docsIndexHref = '/docs/';
export const getDocsIndexHref = (locale: Locale = 'ja') =>
  locale === 'en' ? '/en/docs/' : '/docs/';
export const docHref = (slug: string, locale: Locale = 'ja') =>
  locale === 'en' ? `/en/docs/${slug}/` : `/docs/${slug}/`;
export const getArticlesIndexHref = (locale: Locale = 'ja') =>
  locale === 'en' ? '/en/articles/' : '/articles/';
export const articleHref = (slug: string, locale: Locale = 'ja') =>
  locale === 'en' ? `/en/articles/${slug}/` : `/articles/${slug}/`;

export interface LibraryRegistryLink {
  href: string;
  shortLabel: string;
  buttonLabel: string;
}

export const getLibraryRegistryLink = (
  rawUrl?: string,
  locale: Locale = 'ja',
): LibraryRegistryLink | undefined => {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return undefined;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

    if (host === 'npmjs.com' || host === 'npmjs.org') {
      return {
        href: trimmed,
        shortLabel: 'npm',
        buttonLabel: locale === 'en' ? 'View on npm' : 'npm パッケージを見る',
      };
    }

    if (host === 'skills.sh') {
      return {
        href: trimmed,
        shortLabel: 'skills.sh',
        buttonLabel: locale === 'en' ? 'View on skills.sh' : 'skills.sh で見る',
      };
    }

    if (host === 'github.com' && parsed.pathname.startsWith('/marketplace/')) {
      return {
        href: trimmed,
        shortLabel: 'Marketplace',
        buttonLabel:
          locale === 'en'
            ? 'View on GitHub Marketplace'
            : 'GitHub Marketplace で見る',
      };
    }

    return {
      href: trimmed,
      shortLabel: host,
      buttonLabel: locale === 'en' ? `View on ${host}` : `${host} で見る`,
    };
  } catch {
    return undefined;
  }
};

const DRAFT_MARKDOWN_PATTERN =
  /(?:記載予定|準備中|執筆中)|\b(?:TODO|TBD|WIP)\b/i;

export const getValidProjectMarkdown = (
  markdown?: string,
): string | undefined => {
  const trimmed = markdown?.trim();
  if (!trimmed) return undefined;
  if (trimmed.length < 120 && DRAFT_MARKDOWN_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
};

export const stripMarkdownToPlainText = (
  markdown: string,
  maxLength = 320,
): string => {
  const plain = markdown
    .replace(/^\uFEFF/, '')
    .replace(/^---\n[\s\S]*?\n---(?:\n|$)/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^[#>\-*+|\s]+/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const chars = Array.from(plain);
  return chars.length > maxLength
    ? chars.slice(0, maxLength).join('')
    : chars.join('');
};

export const buildLibrarySearchText = (library: Library): string => {
  const base = `${library.description} ${library.category} ${library.slug} ${library.command} ${stripMarkdownToPlainText(library.markdown, 320)}`;
  const lower = base.toLowerCase();
  const aliases: string[] = [];
  if (lower.includes('google apps script') && !/\bgas\b/i.test(base)) {
    aliases.push('GAS');
  }
  if (/\bgas\b/i.test(base) && !lower.includes('google apps script')) {
    aliases.push('Google Apps Script');
  }
  return aliases.length > 0 ? `${base} ${aliases.join(' ')}` : base;
};

export const projectSlug = (project: Project): string => {
  if (project.slug) return project.slug;
  if (project.librarySlug) return project.librarySlug;
  const shortName = project.name.split(/\s+[-—–]\s+/)[0]?.trim() || project.id;
  return (
    shortName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || project.id
  );
};

export const projectDetailHref = (project: Project, locale: Locale = 'ja') =>
  locale === 'en'
    ? `/en/projects/${projectSlug(project)}/`
    : `/projects/${projectSlug(project)}/`;

export const projectHref = (project: Project, locale: Locale = 'ja') =>
  project.librarySlug
    ? docHref(project.librarySlug, locale)
    : (project.url ?? '#');

export const hasEnglishLibrary = (library: Library): boolean =>
  Boolean(library.descriptionEn?.trim() && library.markdownEn?.trim());

export const hasEnglishProject = (project: Project): boolean => {
  if (!project.descriptionEn?.trim()) return false;
  const hasJaMarkdown = Boolean(getValidProjectMarkdown(project.markdown));
  if (!hasJaMarkdown) return true;
  return Boolean(getValidProjectMarkdown(project.markdownEn));
};

export const hasEnglishArticle = (article: Article): boolean =>
  Boolean(article.titleEn?.trim());

export const localizeLibrary = (library: Library, locale: Locale): Library => {
  if (locale === 'ja') return library;
  return {
    ...library,
    category: library.categoryEn ?? library.category,
    description: library.descriptionEn ?? library.description,
    markdown: library.markdownEn ?? library.markdown,
  };
};

const EN_TAG_LABELS = new Map<string, string>([
  ['Chrome拡張機能', 'Chrome Extension'],
  ['iOS ショートカット', 'iOS Shortcuts'],
  ['セキュリティ', 'Security'],
  ['テスト', 'Testing'],
]);

export const localizeProject = (project: Project, locale: Locale): Project => {
  if (locale === 'ja') return project;
  return {
    ...project,
    category: project.categoryEn ?? project.category,
    description: project.descriptionEn ?? project.description,
    markdown: project.markdownEn ?? project.markdown,
    tags: project.tags.map((tag) => EN_TAG_LABELS.get(tag) ?? tag),
  };
};

export const localizeArticle = (article: Article, locale: Locale): Article => {
  if (locale === 'ja') return article;
  const hasEn = hasEnglishArticle(article);
  return {
    ...article,
    title: article.titleEn ?? article.title,
    description: article.descriptionEn ?? article.description,
    url: hasEn ? articleHref(article.slug, 'en') : article.url,
    tags: article.tags.map((tag) => EN_TAG_LABELS.get(tag) ?? tag),
  };
};

const GREETING_PATTERN =
  /^(?:(?:[^\s、，。！!]{1,20}(?:の皆さん|のみなさん|の方)[、，\s]*)?(?:こんにちは|はじめまして|どうも)[、，！!。📝🦔👋\s]*(?:[^\s、，。！!]{1,20}です[。！!📝🦔👋\s]*)?)+/u;

export const cleanExcerpt = (rawText: string, maxLength = 110): string => {
  const withoutGreeting = rawText
    .replace(GREETING_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim();
  const base = withoutGreeting || rawText.replace(/\s+/g, ' ').trim();
  const chars = Array.from(base);
  return chars.length > maxLength
    ? `${chars.slice(0, maxLength - 1).join('')}…`
    : chars.join('');
};

const TAG_ALIASES: Record<string, string> = {
  googleappsscript: 'GAS',
  gas: 'GAS',
  typescript: 'TypeScript',
  ts: 'TypeScript',
  javascript: 'JavaScript',
  js: 'JavaScript',
  react: 'React',
  vue: 'Vue',
  vite: 'Vite',
  vitest: 'Vitest',
  webauthn: 'WebAuthn',
  e2ee: 'E2EE',
  security: 'セキュリティ',
  githubactions: 'GitHub Actions',
  clasp: 'clasp',
  nodejs: 'Node.js',
  fetch: 'fetch',
  frontend: 'Frontend',
  testing: 'テスト',
  npm: 'npm',
  oss: 'OSS',
  cli: 'CLI',
};

const EVENT_TAG_PATTERN = /(?:fes|contest)\d{4}|^\d{4}/i;

export const normalizeTag = (tag: string, locale: Locale = 'ja'): string => {
  const trimmed = tag.trim();
  const normalized = TAG_ALIASES[trimmed.toLowerCase()] ?? trimmed;
  return locale === 'en'
    ? (EN_TAG_LABELS.get(normalized) ?? normalized)
    : normalized;
};

export const isEventTag = (tag: string): boolean =>
  EVENT_TAG_PATTERN.test(tag.trim());

export const normalizeTags = (
  tags: string[],
  options?: { includeEventTags?: boolean; locale?: Locale },
): string[] => {
  const includeEvents = options?.includeEventTags ?? false;
  const locale = options?.locale ?? 'ja';
  return [
    ...new Set(
      tags
        .filter((tag) => includeEvents || !isEventTag(tag))
        .map((tag) => normalizeTag(tag, locale))
        .filter(Boolean),
    ),
  ];
};

export const rankArticleTags = (
  articles: Pick<Article, 'tags'>[],
  primaryLimit = 5,
  locale: Locale = 'ja',
): { primaryTags: string[]; secondaryTags: string[] } => {
  const counts = new Map<string, number>();

  for (const article of articles) {
    for (const tag of normalizeTags(article.tags, { locale })) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  const sorted = [...counts.entries()]
    .sort(
      (a, b) =>
        b[1] - a[1] || a[0].localeCompare(b[0], locale === 'en' ? 'en' : 'ja'),
    )
    .map(([tag]) => tag);

  return {
    primaryTags: sorted.slice(0, primaryLimit),
    secondaryTags: sorted.slice(primaryLimit),
  };
};

export const findRelatedArticles = (
  articles: Article[],
  target: {
    slug: string;
    name: string;
    tags?: string[];
  },
  limit = 3,
): Article[] => {
  const shortName =
    target.name
      .split(/\s+[-—–]\s+/)[0]
      ?.replace(/^@[a-z0-9_-]+\//i, '')
      .trim() || target.name;
  const primaryTerms = [target.slug, shortName]
    .map((term) => normalize(term))
    .filter((term) => term.length >= 3);
  const targetTags = new Set(normalizeTags(target.tags ?? []));

  const scored = articles
    .filter((article) => article.slug !== target.slug)
    .map((article) => {
      const haystack = normalize(
        `${article.slug} ${article.title} ${article.description}`,
      );
      let score = 0;

      for (const term of primaryTerms) {
        if (haystack.includes(term)) {
          score += 10;
        }
      }

      for (const tag of normalizeTags(article.tags)) {
        if (targetTags.has(tag)) {
          score += 2;
        }
      }

      return { article, score };
    })
    .filter(({ score }) => score >= 4)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ article }) => article);
};

export const getLatestReactionDate = (articles: Article[]): string | null => {
  let latest = 0;
  let latestIso: string | null = null;

  for (const article of articles) {
    for (const reaction of [article.reactions.zenn, article.reactions.qiita]) {
      if (!reaction?.fetchedAt) continue;
      const time = Date.parse(reaction.fetchedAt);
      if (time > latest) {
        latest = time;
        latestIso = reaction.fetchedAt;
      }
    }
  }

  return latestIso;
};

export const normalize = (value: string) =>
  value.normalize('NFKC').toLocaleLowerCase('ja-JP');

export const formatDate = (date: string, locale: Locale = 'ja') =>
  locale === 'en'
    ? new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Tokyo',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(date))
    : new Intl.DateTimeFormat('ja-JP', {
        timeZone: 'Asia/Tokyo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(date));
