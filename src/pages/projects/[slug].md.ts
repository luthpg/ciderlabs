import type { APIRoute, GetStaticPaths } from 'astro';
import { getContent } from '../../lib/cms.server';
import { type Project, projectSlug } from '../../lib/content';
import {
  buildProjectMarkdown,
  markdownResponse,
  requireSiteUrl,
} from '../../lib/llms.server';

export const getStaticPaths = (async () => {
  const { projects } = await getContent();

  return projects.map((project) => ({
    params: { slug: projectSlug(project) },
    props: { project },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ project: Project }, { slug: string }> = ({
  props,
  site,
}) => {
  const siteUrl = requireSiteUrl(site);
  return markdownResponse(buildProjectMarkdown(props.project, siteUrl));
};
