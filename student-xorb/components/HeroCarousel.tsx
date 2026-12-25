import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline';
import type { Article } from '../types';

export default function HeroCarousel({ articles }: { articles: Article[] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (articles.length === 0) return null;

  const activeArticle = articles[activeIndex] || articles[0];
  const supportingArticles = articles.filter((article) => article.id !== activeArticle.id).slice(0, 2);
  const previous = () => setActiveIndex((index) => (index === 0 ? articles.length - 1 : index - 1));
  const next = () => setActiveIndex((index) => (index + 1) % articles.length);

  return (
    <section className="hero-editorial" aria-label="Featured story">
      <div className="hero-section-rule">
        <span className="section-kicker">Student X&apos;Orb · The journal</span>
        <span className="hero-rule-note">Ideas shaping what comes next</span>
      </div>

      <div className="hero-editorial-grid">
        <article className="hero-lead" aria-live="polite">
          <Link href={`/articles/${activeArticle.slug || activeArticle.id}`} className="hero-image-link">
            <Image
              key={activeArticle.id}
              src={activeArticle.imageUrl}
              alt={activeArticle.title}
              fill
              priority
              sizes="(max-width: 760px) 100vw, 68vw"
              className="hero-image"
            />
            <span className="hero-image-shade" aria-hidden="true" />
            <div className="hero-lead-copy">
              <span className="hero-category">{activeArticle.category}</span>
              <h1>{activeArticle.title}</h1>
              {activeArticle.excerpt && <p className="hero-excerpt">{activeArticle.excerpt}</p>}
              <span className="hero-byline">By {activeArticle.author} <span aria-hidden="true">·</span> {activeArticle.readTime}</span>
            </div>
          </Link>
          <div className="hero-controls">
            <Link href={`/articles/${activeArticle.slug || activeArticle.id}`} className="hero-read-link">
              Read the story <span aria-hidden="true">↗</span>
            </Link>
            <div className="hero-control-group" aria-label="Featured story controls">
              <span className="hero-slide-count">{String(activeIndex + 1).padStart(2, '0')} / {String(articles.length).padStart(2, '0')}</span>
              <button type="button" onClick={previous} aria-label="Previous featured story" disabled={articles.length < 2}>
                <ArrowLeftIcon aria-hidden="true" />
              </button>
              <button type="button" onClick={next} aria-label="Next featured story" disabled={articles.length < 2}>
                <ArrowRightIcon aria-hidden="true" />
              </button>
            </div>
          </div>
        </article>

        <aside className="hero-side-stories" aria-label="More stories">
          <div className="hero-side-heading">
            <span className="section-kicker">Also in the journal</span>
            <span className="hero-side-line" aria-hidden="true" />
          </div>
          {supportingArticles.length > 0 ? supportingArticles.map((article, index) => (
            <article className="hero-side-story" key={article.id}>
              <Link href={`/articles/${article.slug || article.id}`} className="hero-side-image">
                <Image
                  src={article.imageUrl}
                  alt=""
                  fill
                  sizes="(max-width: 760px) 36vw, 20vw"
                  className="hero-image"
                />
              </Link>
              <div className="hero-side-copy">
                <span className="story-category">{article.category}</span>
                <h2><Link href={`/articles/${article.slug || article.id}`}>{article.title}</Link></h2>
                <p>By {article.author} <span aria-hidden="true">·</span> {article.readTime}</p>
              </div>
              {index === 0 && <span className="hero-side-separator" aria-hidden="true" />}
            </article>
          )) : (
            <p className="hero-side-empty">More stories will appear here as they are published.</p>
          )}
          <Link href="/#latest" className="hero-all-stories">Explore the latest <span aria-hidden="true">→</span></Link>
        </aside>
      </div>
    </section>
  );
}
