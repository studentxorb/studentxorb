import Link from 'next/link';
import type { Article } from '../types';

export default function NewsTicker({ articles }: { articles: Article[] }) {
  if (articles.length === 0) return null;

  return (
    <section className="news-ticker" aria-label="Latest stories">
      <div className="editorial-wrap news-ticker-inner">
        <span className="news-ticker-label">Latest</span>
        <div className="news-ticker-stories">
          {articles.slice(0, 3).map((article, index) => (
            <Link key={article.id} href={`/articles/${article.slug || article.id}`}>
              {index === 0 && <span className="ticker-dot" aria-hidden="true" />}
              <span>{article.title}</span>
            </Link>
          ))}
        </div>
        <span className="news-ticker-index">{String(articles.length).padStart(2, '0')} stories</span>
      </div>
    </section>
  );
}
