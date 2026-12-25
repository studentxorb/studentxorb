import Image from 'next/image';
import Link from 'next/link';
import type { Article } from '../types';

type Props = {
  article: Article;
  featured?: boolean;
};

export default function EditorialStoryCard({ article, featured = false }: Props) {
  const articleHref = `/articles/${article.slug || article.id}`;

  return (
    <article className={`editorial-story-card${featured ? ' is-featured' : ''}`}>
      <Link href={articleHref} className="editorial-story-link">
        <div className="editorial-story-image-wrap">
          <Image
            src={article.imageUrl}
            alt={article.title}
            fill
            sizes={featured ? '(max-width: 760px) 100vw, 58vw' : '(max-width: 760px) 100vw, 32vw'}
            className="editorial-story-image"
          />
        </div>
        <div className="editorial-story-copy">
          <span className="story-category">{article.category}</span>
          <h3>{article.title}</h3>
          {article.excerpt && <p className="editorial-story-excerpt">{article.excerpt}</p>}
          <p className="editorial-story-byline">By {article.author} <span aria-hidden="true">·</span> {article.readTime}</p>
        </div>
      </Link>
    </article>
  );
}
