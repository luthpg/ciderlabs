import type { APIRoute } from 'astro';
import { getContent } from '../lib/cms.server';
import {
  buildLlmsTxt,
  plainTextResponse,
  requireSiteUrl,
} from '../lib/llms.server';

export const GET: APIRoute = async ({ site }) => {
  const siteUrl = requireSiteUrl(site);
  const { projects, libraries, articles } = await getContent();

  return plainTextResponse(
    buildLlmsTxt({ projects, libraries, articles, siteUrl }),
  );
};
