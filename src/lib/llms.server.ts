import { site } from '../config/site';
import {
  type Article,
  type ArticleDocument,
  cleanExcerpt,
  docHref,
  getLibraryRegistryLink,
  getValidProjectMarkdown,
  type Library,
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

export function buildLibraryMarkdown(library: Library, siteUrl: URL): string {
  const canonicalUrl = new URL(docHref(library.slug), siteUrl).toString();
  const registryLink = getLibraryRegistryLink(library.npmUrl);
  const metaLines = [
    `- URL: ${canonicalUrl}`,
    `- Category: ${library.category}`,
    `- GitHub: ${library.repoUrl}`,
    ...(registryLink
      ? [`- ${registryLink.shortLabel}: ${registryLink.href}`]
      : []),
  ];

  const body = stripLeadingH1(
    sanitizeMarkdownForCopy(library.markdown, {
      description: library.description,
      command: library.command,
    }),
  );

  return [`# ${library.name}`, metaLines.join('\n'), body]
    .filter(Boolean)
    .join('\n\n');
}

export function buildProjectMarkdown(project: Project, siteUrl: URL): string {
  const canonicalUrl = new URL(projectDetailHref(project), siteUrl).toString();
  const metaLines = [
    `- URL: ${canonicalUrl}`,
    `- Category: ${project.category}`,
    ...(project.tags.length > 0 ? [`- Tags: ${project.tags.join(', ')}`] : []),
    ...(project.url ? [`- Live: ${project.url}`] : []),
    ...(project.repoUrl ? [`- GitHub: ${project.repoUrl}`] : []),
    ...(project.librarySlug
      ? [
          `- Docs: ${new URL(`/docs/${project.librarySlug}.md`, siteUrl).toString()}`,
        ]
      : []),
  ];

  const validMarkdown = getValidProjectMarkdown(project.markdown);
  const body = validMarkdown
    ? stripLeadingH1(
        sanitizeMarkdownForCopy(validMarkdown, {
          description: project.description,
        }),
      )
    : project.description.trim();

  return [`# ${project.name}`, metaLines.join('\n'), body]
    .filter(Boolean)
    .join('\n\n');
}

export function buildArticleMarkdown(
  article: ArticleDocument,
  siteUrl: URL,
): string {
  const canonicalUrl = new URL(article.url, siteUrl).toString();
  const tags = normalizeTags(article.tags);
  const metaLines = [
    `- URL: ${canonicalUrl}`,
    `- Published: ${article.date}`,
    ...(article.updatedAt ? [`- Updated: ${article.updatedAt}`] : []),
    ...(tags.length > 0 ? [`- Tags: ${tags.join(', ')}`] : []),
    ...(article.zennUrl ? [`- Zenn: ${article.zennUrl}`] : []),
    ...(article.qiitaUrl ? [`- Qiita: ${article.qiitaUrl}`] : []),
  ];

  const body = stripLeadingH1(article.markdown);

  return [`# ${article.title}`, metaLines.join('\n'), body]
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
  const sections: string[] = [
    `# ${site.name}`,
    `> ${normalizeOneLine(site.description)}`,
    [
      `- Website: ${new URL('/', siteUrl).toString()}`,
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
          const href = new URL(`/docs/${library.slug}.md`, siteUrl).toString();
          return `- [${library.name}](${href}): ${normalizeOneLine(library.description)}`;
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
          const href = new URL(`/projects/${slug}.md`, siteUrl).toString();
          return `- [${project.name}](${href}): ${normalizeOneLine(project.description)}`;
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
          const href = new URL(
            `/articles/${article.slug}.md`,
            siteUrl,
          ).toString();
          const excerpt = cleanExcerpt(article.description, 140);
          return `- [${article.title}](${href}): ${normalizeOneLine(excerpt)}`;
        }),
      ].join('\n'),
    );
  }

  return sections.join('\n\n');
}

export function buildLlmsFullTxt(params: {
  projects: Project[];
  libraries: Library[];
  siteUrl: URL;
}): string {
  const { projects, libraries, siteUrl } = params;
  const header = [
    `# ${site.name} — Full Documentation`,
    `> ${normalizeOneLine(site.description)}`,
    `For individual technical articles, see ${new URL('/llms.txt', siteUrl).toString()}.`,
  ].join('\n\n');

  const docs = [
    ...libraries.map((library) => buildLibraryMarkdown(library, siteUrl)),
    ...projects.map((project) => buildProjectMarkdown(project, siteUrl)),
  ];

  return [header, ...docs].join('\n\n---\n\n');
}
