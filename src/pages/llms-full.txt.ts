import type { APIRoute } from 'astro';
import { getContent } from '../lib/cms.server';
import {
  buildLlmsFullTxt,
  plainTextResponse,
  requireSiteUrl,
} from '../lib/llms.server';

export const GET: APIRoute = async ({ site }) => {
  const siteUrl = requireSiteUrl(site);
  const { projects, libraries } = await getContent();

  return plainTextResponse(buildLlmsFullTxt({ projects, libraries, siteUrl }));
};
