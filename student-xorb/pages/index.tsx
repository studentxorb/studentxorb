import { useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import NewsTicker from '../components/NewsTicker';
import HeroCarousel from '../components/HeroCarousel';
import CategoryTabs from '../components/CategoryTabs';
import DeepCard from '../components/DeepCard';
import EditorialStoryCard from '../components/EditorialStoryCard';
import NewsletterSignup from '../components/NewsletterSignup';
import type { Article } from '../types';
import fs from 'fs';
import path from 'path';
import { isPublicArticle } from '../utils/articleVisibility';

export async function getStaticProps() {
  const filePath = path.join(process.cwd(), 'data', 'articles.json');
  const jsonData = fs.readFileSync(filePath, 'utf8');
  const articles: Article[] = JSON.parse(jsonData);

  return { props: { articles: articles.filter(isPublicArticle) }, revalidate: 60 };
}

export default function Home({ articles }: { articles: Article[] }) {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState('All');
  const searchQuery = router.isReady && typeof router.query.q === 'string' ? router.query.q.trim() : '';

  const visibleArticles = useMemo(() => {
    const normalizedQuery = searchQuery.toLocaleLowerCase();

    return articles.filter((article) => {
      const matchesCategory = activeCategory === 'All' || article.category === activeCategory;
      const searchableText = [article.title, article.category, article.author, article.excerpt]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase();

      return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });
  }, [activeCategory, articles, searchQuery]);

  const handleCategorySelect = (category: string) => {
    setActiveCategory(category);
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('latest')?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  return (
    <main className="home-editorial">
      <NewsTicker articles={articles} />

      <div className="editorial-wrap home-hero-wrap">
        <HeroCarousel articles={articles.slice(0, 3)} />
      </div>

      <section className="editorial-wrap editorial-section latest-section" id="latest" aria-labelledby="latest-title">
        <div className="section-heading">
          <div>
            <p className="section-kicker">The journal · Latest stories</p>
            <h2 id="latest-title" className="section-title">Ideas in motion.</h2>
          </div>
          {searchQuery ? (
            <div className="search-summary">
              <span>Search results for</span>
              <strong>“{searchQuery}”</strong>
              <Link href="/#latest" className="text-link">Clear search</Link>
            </div>
          ) : (
            <p className="section-note">Perspectives on learning, ambition and the changing world.</p>
          )}
        </div>

        {visibleArticles.length > 0 ? (
          <div className="story-grid">
            {visibleArticles.map((article, index) => (
              <EditorialStoryCard key={article.id} article={article} featured={index === 0} />
            ))}
          </div>
        ) : (
          <div className="empty-stories" role="status">
            <p className="section-kicker">No stories found</p>
            <p>Try another title, author or topic.</p>
          </div>
        )}
      </section>

      <section className="category-section" id="categories" aria-labelledby="categories-title">
        <div className="editorial-wrap">
          <div className="section-heading category-heading">
            <div>
              <p className="section-kicker">Find your next read</p>
              <h2 id="categories-title" className="section-title">Explore by subject.</h2>
            </div>
            <p className="section-note">Choose a topic to shape the latest stories above.</p>
          </div>
          <CategoryTabs
            articles={articles}
            activeCategory={activeCategory}
            onSelect={handleCategorySelect}
          />
        </div>
      </section>

      {articles.length > 0 && (
        <section className="editorial-wrap editorial-section editors-section" aria-labelledby="editors-title">
          <div className="section-heading editors-heading">
            <div>
              <p className="section-kicker">The edit</p>
          <h2 id="editors-title" className="section-title">A closer look.</h2>
            </div>
            <p className="section-note">Selected stories, told with room to think.</p>
          </div>
          <div className="editors-picks-grid">
            {(articles.slice(1, 3).length > 0 ? articles.slice(1, 3) : articles.slice(0, 1)).map((article) => (
              <DeepCard key={article.id} article={article} />
            ))}
          </div>
        </section>
      )}

      <div className="editorial-wrap newsletter-wrap" id="newsletter">
        <NewsletterSignup />
      </div>
    </main>
  );
}
