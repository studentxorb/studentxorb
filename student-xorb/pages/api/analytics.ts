import type { NextApiRequest, NextApiResponse } from 'next';
import path from 'path';
import fs from 'fs';
import type { Article } from '../../types';
import { withAdminAuth } from '../../utils/authMiddleware';
import { ANALYTICS_ROLES } from '../../utils/articlePermissions';

type Analytics = {
  visitors: number;
  pageViews: number;
  sessions: number;
  popularArticles: { id: string; title: string; views: number }[];
  popularCategories: { name: string; views: number }[];
};

const dataFilePath = path.join(process.cwd(), 'data', 'articles.json');

function handler(_req: NextApiRequest, res: NextApiResponse) {
  // For demonstration, compute simple aggregates from articles data.
  const json = fs.readFileSync(dataFilePath, 'utf8');
  const articles = JSON.parse(json) as Article[];

  // Placeholder visitor/session numbers – in a real system would come from analytics provider.
  const visitors = 1234;
  const sessions = 987;
  const pageViews = articles.length * 10; // assume avg 10 views each

  // Popular articles – take first 5 as stub and assign random view counts.
  const popularArticles = articles.slice(0, 5).map((a) => ({
    id: a.id,
    title: a.title,
    views: Math.floor(Math.random() * 5000) + 100,
  }));

  // Popular categories – count articles per category.
  const categoryMap: Record<string, number> = {};
  articles.forEach((a) => {
    categoryMap[a.category] = (categoryMap[a.category] || 0) + 1;
  });
  const popularCategories = Object.entries(categoryMap)
    .map(([name, count]) => ({ name, views: count * 100 }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  const data: Analytics = {
    visitors,
    sessions,
    pageViews,
    popularArticles,
    popularCategories,
  };

  res.status(200).json(data);
}

export default withAdminAuth(handler, { GET: ANALYTICS_ROLES });
