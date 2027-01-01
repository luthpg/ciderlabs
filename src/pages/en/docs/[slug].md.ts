import type { APIRoute, GetStaticPaths } from 'astro';
import { getContent } from '../../../lib/cms.server';
import { hasEnglishLibrary, type Library } from '../../../lib/content';
import {
  buildLibraryMarkdown,
  markdownResponse,
  requireSiteUrl,
} from '../../../lib/llms.server';

export const getStaticPaths = (async () => {
  const { libraries } = await getContent();

  return libraries.filter(hasEnglishLibrary).map((library) => ({
    params: { slug: library.slug },
    props: { library },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ library: Library }, { slug: string }> = ({
  props,
  site,
}) => {
  const siteUrl = requireSiteUrl(site);
  return markdownResponse(buildLibraryMarkdown(props.library, siteUrl, 'en'));
};
