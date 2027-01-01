import type { APIRoute, GetStaticPaths } from 'astro';
import { getContent } from '../../../lib/cms.server';
import {
  hasEnglishLibrary,
  hasEnglishProject,
  type Project,
  projectSlug,
} from '../../../lib/content';
import {
  buildProjectMarkdown,
  markdownResponse,
  requireSiteUrl,
} from '../../../lib/llms.server';

export const getStaticPaths = (async () => {
  const { projects, libraries } = await getContent();
  const translatedLibrarySlugs = new Set(
    libraries.filter(hasEnglishLibrary).map((lib) => lib.slug),
  );

  return projects.filter(hasEnglishProject).map((project) => ({
    params: { slug: projectSlug(project) },
    props: {
      project,
      linkedLibraryHasEn: Boolean(
        project.librarySlug && translatedLibrarySlugs.has(project.librarySlug),
      ),
    },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<
  { project: Project; linkedLibraryHasEn: boolean },
  { slug: string }
> = ({ props, site }) => {
  const siteUrl = requireSiteUrl(site);
  return markdownResponse(
    buildProjectMarkdown(props.project, siteUrl, {
      locale: 'en',
      linkedLibraryHasEn: props.linkedLibraryHasEn,
    }),
  );
};
