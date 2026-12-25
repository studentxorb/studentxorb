import Image from 'next/image';
import Link from 'next/link';

import { Article } from '../types';

export default function ArticleCard({ article }: { article: Article }) {
  return (
    <article className="bg-white rounded-lg overflow-hidden shadow-md hover:shadow-xl transition-shadow">
      <Image src={article.imageUrl} alt={article.title} width={800} height={600} className="w-full h-48 object-cover" />
      <div className="p-4">
        <p className="text-sm text-primary font-medium">{article.category}</p>
        <h3 className="text-lg font-semibold mt-2 line-clamp-2">{article.title}</h3>
        <p className="text-sm text-gray-500 mt-1">By {article.author} • {article.readTime}</p>
      </div>
    </article>
  );
}
