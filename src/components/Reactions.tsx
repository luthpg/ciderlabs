import '../styles/articles.css';
import type { Locale } from '../i18n/ui';
import { type Article, formatDate } from '../lib/content';

export default function Reactions({
  article,
  showFetchedAt = false,
  locale = 'ja',
}: {
  article: Pick<Article, 'zennUrl' | 'qiitaUrl' | 'reactions'>;
  showFetchedAt?: boolean;
  locale?: Locale;
}) {
  const isEn = locale === 'en';
  const sources = [
    {
      name: 'Zenn',
      url: article.zennUrl,
      value: article.reactions.zenn,
    },
    {
      name: 'Qiita',
      url: article.qiitaUrl,
      value: article.reactions.qiita,
    },
  ].filter((source) => source.url);

  if (!sources.length) return null;

  return (
    // biome-ignore lint/a11y/useSemanticElements: リンク群（非フォーム要素）のグループ化のため role="group" を使用
    <div
      role="group"
      className="platform-reactions"
      aria-label={
        isEn ? 'External platform reactions' : '外部サービスのリアクション'
      }
    >
      {sources.map(({ name, url, value }) => {
        const hasLikes = value != null;
        const hasStocks = value != null && value.stocks !== undefined;
        const hasComments = value != null && value.comments > 0;

        return (
          <div className="platform-reaction" key={name}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <strong>{name} ↗</strong>
            </a>

            {hasLikes && (
              <span>
                {isEn
                  ? `${value.likes} ${value.likes === 1 ? 'like' : 'likes'}`
                  : `いいね ${value.likes}`}
              </span>
            )}

            {hasStocks && (
              <span>
                {isEn
                  ? `${value.stocks} ${value.stocks === 1 ? 'stock' : 'stocks'}`
                  : `ストック ${value.stocks}`}
              </span>
            )}

            {hasComments && (
              <a href={url} target="_blank" rel="noopener noreferrer">
                {isEn
                  ? `${value.comments} ${value.comments === 1 ? 'comment' : 'comments'}`
                  : `コメント ${value.comments}`}
              </a>
            )}

            {showFetchedAt && value?.fetchedAt && (
              <small>
                {isEn ? 'Updated ' : '取得 '}
                <time dateTime={value.fetchedAt} title={value.fetchedAt}>
                  {formatDate(value.fetchedAt, locale)}
                </time>
              </small>
            )}
          </div>
        );
      })}
    </div>
  );
}
