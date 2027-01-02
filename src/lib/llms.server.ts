import { site } from '../config/site';
import { type Locale, siteMeta } from '../i18n/ui';
import {
  type Article,
  type ArticleDocument,
  articleHref,
  cleanExcerpt,
  docHref,
  getLibraryRegistryLink,
  getValidProjectMarkdown,
  hasEnglishArticle,
  hasEnglishLibrary,
  hasEnglishProject,
  type Library,
  localizeArticle,
  localizeLibrary,
  localizeProject,
  normalizeTags,
  type Project,
  projectDetailHref,
  projectSlug,
} from './content';
import { sanitizeMarkdownForCopy } from './markdown.server';

export function requireSiteUrl(siteUrl: URL | undefined): URL {
  if (!siteUrl) {
    throw new Error('astro.config.mjs に site を設定してください');
  }
  return siteUrl;
}

export function markdownResponse(body: string): Response {
  return new Response(`${body.trimEnd()}\n`, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
}

export function plainTextResponse(body: string): Response {
  return new Response(`${body.trimEnd()}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}

function normalizeOneLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function stripLeadingH1(markdown: string): string {
  return markdown.replace(/^#[ \t]+[^\n]+\n+/, '').trim();
}

export function buildLibraryMarkdown(
  library: Library,
  siteUrl: URL,
  locale: Locale = 'ja',
): string {
  const localized = localizeLibrary(library, locale);
  const canonicalUrl = new URL(
    docHref(localized.slug, locale),
    siteUrl,
  ).toString();
  const registryLink = getLibraryRegistryLink(localized.npmUrl, locale);
  const metaLines = [
    `- URL: ${canonicalUrl}`,
    `- Category: ${localized.category}`,
    `- GitHub: ${localized.repoUrl}`,
    ...(registryLink
      ? [`- ${registryLink.shortLabel}: ${registryLink.href}`]
      : []),
  ];

  const body = stripLeadingH1(
    sanitizeMarkdownForCopy(localized.markdown, {
      description: localized.description,
      command: localized.command,
    }),
  );

  return [`# ${localized.name}`, metaLines.join('\n'), body]
    .filter(Boolean)
    .join('\n\n');
}

export function buildProjectMarkdown(
  project: Project,
  siteUrl: URL,
  options?: { locale?: Locale; linkedLibraryHasEn?: boolean },
): string {
  const locale = options?.locale ?? 'ja';
  const localized = localizeProject(project, locale);
  const canonicalUrl = new URL(
    projectDetailHref(localized, locale),
    siteUrl,
  ).toString();
  const docsMdPath =
    locale === 'en' && options?.linkedLibraryHasEn
      ? `/en/docs/${localized.librarySlug}.md`
      : `/docs/${localized.librarySlug}.md`;
  const metaLines = [
    `- URL: ${canonicalUrl}`,
    `- Category: ${localized.category}`,
    ...(localized.tags.length > 0
      ? [`- Tags: ${localized.tags.join(', ')}`]
      : []),
    ...(localized.url ? [`- Live: ${localized.url}`] : []),
    ...(localized.repoUrl ? [`- GitHub: ${localized.repoUrl}`] : []),
    ...(localized.librarySlug
      ? [`- Docs: ${new URL(docsMdPath, siteUrl).toString()}`]
      : []),
  ];

  const validMarkdown = getValidProjectMarkdown(localized.markdown);
  const body = validMarkdown
    ? stripLeadingH1(
        sanitizeMarkdownForCopy(validMarkdown, {
          description: localized.description,
        }),
      )
    : localized.description.trim();

  return [`# ${localized.name}`, metaLines.join('\n'), body]
    .filter(Boolean)
    .join('\n\n');
}

export function buildArticleMarkdown(
  article: ArticleDocument,
  siteUrl: URL,
  locale: Locale = 'ja',
): string {
  const useEn =
    locale === 'en' && Boolean(article.titleEn && article.markdownEn);
  const title = useEn ? (article.titleEn ?? article.title) : article.title;
  const markdown = useEn
    ? (article.markdownEn ?? article.markdown)
    : article.markdown;
  const canonicalUrl = new URL(
    useEn ? articleHref(article.slug, 'en') : article.url,
    siteUrl,
  ).toString();
  const tags = normalizeTags(article.tags, { locale: useEn ? 'en' : 'ja' });
  const metaLines = [
    `- URL: ${canonicalUrl}`,
    `- Published: ${article.date}`,
    ...(article.updatedAt ? [`- Updated: ${article.updatedAt}`] : []),
    ...(tags.length > 0 ? [`- Tags: ${tags.join(', ')}`] : []),
    ...(article.zennUrl ? [`- Zenn: ${article.zennUrl}`] : []),
    ...(article.qiitaUrl ? [`- Qiita: ${article.qiitaUrl}`] : []),
  ];

  const body = stripLeadingH1(markdown);

  return [`# ${title}`, metaLines.join('\n'), body]
    .filter(Boolean)
    .join('\n\n');
}

export function buildLlmsTxt(params: {
  projects: Project[];
  libraries: Library[];
  articles: Article[];
  siteUrl: URL;
}): string {
  const { projects, libraries, articles, siteUrl } = params;
  const hasAnyEn =
    libraries.some(hasEnglishLibrary) ||
    projects.some(hasEnglishProject) ||
    articles.some(hasEnglishArticle);
  const siteDescription = hasAnyEn ? siteMeta.en.description : site.description;
  const sections: string[] = [
    `# ${site.name}`,
    `> ${normalizeOneLine(siteDescription)}`,
    [
      `- Website (EN): ${new URL('/en/', siteUrl).toString()}`,
      `- Website (JA): ${new URL('/', siteUrl).toString()}`,
      `- Full Documentation (Libraries & Projects): ${new URL('/llms-full.txt', siteUrl).toString()}`,
      `- RSS: ${new URL('/rss.xml', siteUrl).toString()}`,
      `- GitHub: ${site.github}`,
    ].join('\n'),
  ];

  if (libraries.length > 0) {
    sections.push(
      [
        '## Libraries & Documentation',
        '',
        ...libraries.map((library) => {
          const useEn = hasEnglishLibrary(library);
          const localized = useEn ? localizeLibrary(library, 'en') : library;
          const href = new URL(
            useEn ? `/en/docs/${library.slug}.md` : `/docs/${library.slug}.md`,
            siteUrl,
          ).toString();
          return `- [${localized.name}](${href}): ${normalizeOneLine(localized.description)}`;
        }),
      ].join('\n'),
    );
  }

  if (projects.length > 0) {
    sections.push(
      [
        '## Projects',
        '',
        ...projects.map((project) => {
          const slug = projectSlug(project);
          const useEn = hasEnglishProject(project);
          const localized = useEn ? localizeProject(project, 'en') : project;
          const href = new URL(
            useEn ? `/en/projects/${slug}.md` : `/projects/${slug}.md`,
            siteUrl,
          ).toString();
          return `- [${localized.name}](${href}): ${normalizeOneLine(localized.description)}`;
        }),
      ].join('\n'),
    );
  }

  if (articles.length > 0) {
    sections.push(
      [
        '## Articles',
        '',
        ...articles.map((article) => {
          const useEn = hasEnglishArticle(article);
          const localized = useEn ? localizeArticle(article, 'en') : article;
          const href = new URL(
            useEn
              ? `/en/articles/${article.slug}.md`
              : `/articles/${article.slug}.md`,
            siteUrl,
          ).toString();
          const excerpt = cleanExcerpt(localized.description, 140);
          return `- [${localized.title}](${href}): ${normalizeOneLine(excerpt)}`;
        }),
      ].join('\n'),
    );
  }

  const jaOptionalLines = [
    ...libraries.filter(hasEnglishLibrary).map((library) => {
      const href = new URL(`/docs/${library.slug}.md`, siteUrl).toString();
      return `- [${library.name} (JA)](${href}): ${normalizeOneLine(library.description)}`;
    }),
    ...projects.filter(hasEnglishProject).map((project) => {
      const slug = projectSlug(project);
      const href = new URL(`/projects/${slug}.md`, siteUrl).toString();
      return `- [${project.name} (JA)](${href}): ${normalizeOneLine(project.description)}`;
    }),
    ...articles.filter(hasEnglishArticle).map((article) => {
      const href = new URL(`/articles/${article.slug}.md`, siteUrl).toString();
      const excerpt = cleanExcerpt(article.description, 140);
      return `- [${article.title} (JA)](${href}): ${normalizeOneLine(excerpt)}`;
    }),
  ];

  if (jaOptionalLines.length > 0) {
    sections.push(['## Optional', '', ...jaOptionalLines].join('\n'));
  }

  return sections.join('\n\n');
}

export function buildLlmsFullTxt(params: {
  projects: Project[];
  libraries: Library[];
  siteUrl: URL;
}): string {
  const { projects, libraries, siteUrl } = params;
  const hasAnyEn =
    libraries.some(hasEnglishLibrary) || projects.some(hasEnglishProject);
  const siteDescription = hasAnyEn ? siteMeta.en.description : site.description;
  const header = [
    `# ${site.name} — Full Documentation`,
    `> ${normalizeOneLine(siteDescription)}`,
    `For individual technical articles, see ${new URL('/llms.txt', siteUrl).toString()}.`,
  ].join('\n\n');

  const translatedLibrarySlugs = new Set(
    libraries.filter(hasEnglishLibrary).map((lib) => lib.slug),
  );

  const docs = [
    ...libraries.map((library) =>
      buildLibraryMarkdown(
        library,
        siteUrl,
        hasEnglishLibrary(library) ? 'en' : 'ja',
      ),
    ),
    ...projects.map((project) =>
      buildProjectMarkdown(project, siteUrl, {
        locale: hasEnglishProject(project) ? 'en' : 'ja',
        linkedLibraryHasEn: Boolean(
          project.librarySlug &&
            translatedLibrarySlugs.has(project.librarySlug),
        ),
      }),
    ),
  ];

  return [header, ...docs].join('\n\n---\n\n');
}
