import Image from 'next/image';
import Link from 'next/link';
import type { Article } from '../types';

type Props = {
  article: Article;
};

export default function DeepCard({ article }: Props) {
  const articleHref = `/articles/${article.slug || article.id}`;

  return (
    <article className="editors-feature">
      <Link href={articleHref} className="editors-feature-image">
        <Image
          src={article.imageUrl}
          alt={article.title}
          fill
          sizes="(max-width: 760px) 100vw, 50vw"
          className="editorial-story-image"
        />
      </Link>
      <div className="editors-feature-copy">
        <span className="story-category">{article.category}</span>
        <h3><Link href={articleHref}>{article.title}</Link></h3>
        {article.excerpt && <p>{article.excerpt}</p>}
        <p className="editorial-story-byline">By {article.author} <span aria-hidden="true">·</span> {article.readTime}</p>
        <Link href={articleHref} className="text-link">Continue reading <span aria-hidden="true">↗</span></Link>
      </div>
    </article>
  );
}
