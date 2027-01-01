import type { APIRoute } from 'astro';

import { getContent } from '../../lib/cms.server';
import {
  buildLibrarySearchText,
  cleanExcerpt,
  docHref,
  hasEnglishLibrary,
  hasEnglishProject,
  localizeLibrary,
  localizeProject,
  normalizeTags,
  projectDetailHref,
  type SearchItem,
} from '../../lib/content';

export const GET: APIRoute = async () => {
  const { projects, articles, libraries } = await getContent();

  const items: SearchItem[] = [
    ...projects.map((project) => {
      const hasEn = hasEnglishProject(project);
      const localized = localizeProject(project, 'en');
      return {
        title: localized.name,
        href: projectDetailHref(project, hasEn ? 'en' : 'ja'),
        kind: hasEn ? 'Project' : 'Project (JA)',
        type: 'project' as const,
        keywords: `${localized.description} ${localized.category} ${localized.tags.join(' ')}`,
      };
    }),
    ...libraries.map((library) => {
      const hasEn = hasEnglishLibrary(library);
      const localized = localizeLibrary(library, 'en');
      return {
        title: localized.name,
        href: docHref(library.slug, hasEn ? 'en' : 'ja'),
        kind: hasEn ? 'Docs' : 'Docs (JA)',
        type: 'docs' as const,
        keywords: buildLibrarySearchText(localized),
      };
    }),
    ...articles.map((article) => ({
      title: article.title,
      href: article.url,
      kind: 'Article (JA)',
      type: 'article' as const,
      keywords: `${cleanExcerpt(article.description, Number.POSITIVE_INFINITY)} ${normalizeTags(article.tags).join(' ')}`,
    })),
  ];

  return Response.json(items);
};
