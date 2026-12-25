import type { Article } from '../types';

type Props = {
  articles: Article[];
  activeCategory: string;
  onSelect: (category: string) => void;
};

export default function CategoryTabs({ articles, activeCategory, onSelect }: Props) {
  const categories = Array.from(new Set(articles.map((article) => article.category)));
  const options = ['All', ...categories];

  return (
    <nav className="category-navigation" aria-label="Filter stories by category">
      {options.map((category) => (
        <button
          type="button"
          key={category}
          className={`category-option${activeCategory === category ? ' is-active' : ''}`}
          aria-pressed={activeCategory === category}
          onClick={() => onSelect(category)}
        >
          {category}
          <span aria-hidden="true">↗</span>
        </button>
      ))}
    </nav>
  );
}
