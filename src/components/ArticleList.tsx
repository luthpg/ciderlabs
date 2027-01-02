import { useState } from 'react';
import type { Locale } from '../i18n/ui';
import {
  type Article,
  cleanExcerpt,
  formatDate,
  getLatestReactionDate,
  hasEnglishArticle,
  localizeArticle,
  normalizeTags,
  rankArticleTags,
} from '../lib/content';
import Reactions from './Reactions';

export default function ArticleList({
  articles,
  limit,
  showFilters = true,
  locale = 'ja',
}: {
  articles: Article[];
  limit?: number;
  showFilters?: boolean;
  locale?: Locale;
}) {
  const isEn = locale === 'en';
  const [active, setActive] = useState<string | null>(null);
  const [showAllTags, setShowAllTags] = useState(false);

  const normalizedArticles = articles.map((article) => {
    const localized = localizeArticle(article, locale);
    return {
      ...localized,
      isFallbackJa: isEn && !hasEnglishArticle(article),
      tags: normalizeTags(localized.tags, { locale }),
      description: cleanExcerpt(localized.description),
    };
  });

  const { primaryTags, secondaryTags } = rankArticleTags(
    normalizedArticles,
    5,
    locale,
  );

  const filtered =
    active === null
      ? normalizedArticles
      : normalizedArticles.filter((article) => article.tags.includes(active));

  const visible = limit != null ? filtered.slice(0, limit) : filtered;
  const latestReactionDate = getLatestReactionDate(articles);

  const isSecondaryActive = active !== null && secondaryTags.includes(active);
  const hiddenSecondaryCount =
    secondaryTags.length - (isSecondaryActive ? 1 : 0);
  const displayedTags = showAllTags
    ? [...primaryTags, ...secondaryTags]
    : isSecondaryActive
      ? [...primaryTags, active]
      : primaryTags;

  return (
    <>
      {showFilters && (
        <div className="filters-bar">
          {/* biome-ignore lint/a11y/useSemanticElements: 非フォーム要素のグループ化のため role="group" を使用 */}
          <div
            role="group"
            className="filters"
            aria-label={isEn ? 'Article categories' : '記事のカテゴリ'}
          >
            {[null, ...displayedTags].map((tag) => (
              <button
                key={tag ?? 'all'}
                type="button"
                aria-pressed={active === tag}
                onClick={() => setActive(tag)}
              >
                {tag ??
                  (isEn
                    ? `All (${normalizedArticles.length})`
                    : `すべて (${normalizedArticles.length})`)}
              </button>
            ))}

            {(showAllTags || hiddenSecondaryCount > 0) &&
              secondaryTags.length > 0 && (
                <button
                  type="button"
                  className="filter-more-toggle"
                  aria-expanded={showAllTags}
                  onClick={() => setShowAllTags((prev) => !prev)}
                >
                  {showAllTags
                    ? isEn
                      ? 'Hide extra tags'
                      : '詳細タグを閉じる'
                    : isEn
                      ? `More tags (+${hiddenSecondaryCount})`
                      : `詳細なタグで絞り込む (+${hiddenSecondaryCount})`}
                </button>
              )}
          </div>

          <div className="filters-meta">
            <p className="filters-status" role="status">
              {active === null ? (
                <span>
                  {isEn
                    ? `Showing all ${visible.length} ${visible.length === 1 ? 'article' : 'articles'}`
                    : `全${visible.length}件を表示中`}
                </span>
              ) : (
                <>
                  <span>
                    {isEn ? (
                      <>
                        {visible.length}{' '}
                        {visible.length === 1 ? 'article' : 'articles'} tagged "
                        <strong>{active}</strong>"
                      </>
                    ) : (
                      <>
                        「<strong>{active}</strong>」の記事 {visible.length}件
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    className="filter-reset"
                    onClick={() => setActive(null)}
                  >
                    {isEn ? 'Clear filter' : '絞り込みを解除'}
                  </button>
                </>
              )}
            </p>

            {latestReactionDate && (
              <p className="reaction-date-note">
                {isEn ? 'Reactions updated: ' : '外部指標の集計日: '}
                <time dateTime={latestReactionDate}>
                  {formatDate(latestReactionDate, locale)}
                </time>
              </p>
            )}
          </div>
        </div>
      )}

      {!showFilters && latestReactionDate && (
        <p className="reaction-date-note mb-3">
          {isEn ? 'Reactions updated: ' : '外部指標の集計日: '}
          <time dateTime={latestReactionDate}>
            {formatDate(latestReactionDate, locale)}
          </time>
        </p>
      )}

      <div className="article-list">
        {visible.map((article) => (
          <article className="article-entry" key={article.id}>
            <a className="article-row" href={article.url}>
              <time dateTime={article.date}>
                {formatDate(article.date, locale)}
              </time>

              <div>
                <div className="tags">
                  {article.isFallbackJa && <span>JA</span>}
                  {article.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>

                <h3>{article.title}</h3>

                <p className="article-summary">{article.description}</p>
              </div>

              <span aria-hidden="true">→</span>
            </a>

            <Reactions article={article} locale={locale} />
          </article>
        ))}
      </div>

      {!visible.length && (
        <p className="py-8">
          {isEn ? 'No matching articles found.' : '該当する記事はありません。'}
        </p>
      )}
    </>
  );
}
