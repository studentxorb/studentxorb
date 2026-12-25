import type { GetServerSideProps } from 'next';
import { readArticles } from '../utils/articleStore';
import { isPublicArticle } from '../utils/articleVisibility';
import { siteUrl } from '../utils/sitePath';

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const articles = await readArticles();
  const urls = [
    siteUrl('/'),
    'https://studentxorb.com/college-planner/',
    ...articles.filter(isPublicArticle).map((article) =>
      siteUrl(`/articles/${encodeURIComponent(article.slug || article.id)}/`),
    ),
  ];

  res.setHeader('Content-Type', 'application/xml; charset=UTF-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.end([
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url><loc>${url}</loc></url>`),
    '</urlset>',
  ].join('\n'));

  return { props: {} };
};

export default function Sitemap() {
  return null;
}
