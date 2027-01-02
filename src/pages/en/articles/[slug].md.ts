import type { APIRoute, GetStaticPaths } from 'astro';
import { getArticleDocuments } from '../../../lib/articles.server';
import type { ArticleDocument } from '../../../lib/content';
import {
  buildArticleMarkdown,
  markdownResponse,
  requireSiteUrl,
} from '../../../lib/llms.server';

export const getStaticPaths = (() =>
  getArticleDocuments()
    .filter((article) => Boolean(article.titleEn && article.markdownEn))
    .map((article) => ({
      params: { slug: article.slug },
      props: { article },
    }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ article: ArticleDocument }, { slug: string }> = ({
  props,
  site,
}) => {
  const siteUrl = requireSiteUrl(site);
  return markdownResponse(buildArticleMarkdown(props.article, siteUrl, 'en'));
};
