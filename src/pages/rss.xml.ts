import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { site } from '../config/site';
import { getArticles } from '../lib/articles.server';
import { cleanExcerpt, normalizeTags } from '../lib/content';

export const GET: APIRoute = ({ site: siteUrl }) => {
  if (!siteUrl) {
    throw new Error('astro.config.mjs に site を設定してください');
  }

  const articles = getArticles();

  return rss({
    title: `${site.name} — 技術記事`,
    description: site.description,
    site: siteUrl,
    items: articles.map((article) => ({
      title: article.title,
      link: article.url,
      pubDate: new Date(article.date),
      description: cleanExcerpt(article.description, 200),
      categories: normalizeTags(article.tags),
    })),
    customData: '<language>ja</language>',
  });
};
