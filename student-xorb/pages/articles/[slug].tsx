import Header from '../../components/Header';
import { sitePath, siteUrl } from '../../utils/sitePath';
import Image from 'next/image';
import AuthorCard from '../../components/AuthorCard';
import ArticleCard from '../../components/ArticleCard';
import { Article } from '../../types';
import { GetStaticPaths, GetStaticProps } from 'next';
import { readArticles } from '../../utils/articleStore';
import { useEffect, useState } from 'react';
import { isPublicArticle } from '../../utils/articleVisibility';
import { sanitizeArticleHtml } from '../../utils/articleWorkflow';
import { NextSeo } from 'next-seo';

interface Props {
  article: Article;
}

export const getStaticPaths: GetStaticPaths = async () => {
  const articles = await readArticles();
  const paths = articles.filter(isPublicArticle).map((a) => ({ params: { slug: a.id } }));
  return { paths, fallback: 'blocking' };
};

export const getStaticProps: GetStaticProps = async ({ params }) => {
  const slug = params?.slug as string;
  const articles = await readArticles();
  const article = articles.find((a) => (a.id === slug || a.slug === slug) && isPublicArticle(a));
  if (!article) {
    return { notFound: true, revalidate: 60 };
  }
  return { props: { article: { ...article, content: article.content ? sanitizeArticleHtml(article.content) : article.content } }, revalidate: 60 };
};

export default function ArticlePage({ article }: Props) {
  const [related, setRelated] = useState<Article[]>([]);
  const canonicalUrl = siteUrl(`/articles/${encodeURIComponent(article.slug || article.id)}/`);

  useEffect(() => {
    // Load all articles and filter out the current one for related display
    fetch(sitePath('/api/articles'))
      .then((res) => res.json())
      .then((data: Article[]) => setRelated(data.filter((a) => a.id !== article.id)));
  }, [article.id]);

  return (
    <>
      <NextSeo
        canonical={canonicalUrl}
        title={article.seoTitle || article.title}
        description={article.seoDescription || article.excerpt}
        openGraph={{
          url: canonicalUrl,
          title: article.seoTitle || article.title,
          description: article.seoDescription || article.excerpt,
          images: (article.ogImage || article.imageUrl) ? [{ url: article.ogImage || article.imageUrl }] : undefined,
        }}
      />
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-4">{article.title}</h1>
        <p className="text-sm text-gray-500 mb-2">
          By {article.author} • {article.readTime}
        </p>
        {article.authorBio && <AuthorCard author={article.author} authorBio={article.authorBio} />}
        {article.imageUrl && <Image src={article.imageUrl} alt={article.title} className="w-full h-auto mb-6" width={1280} height={800} unoptimized />}
        {article.content ? (
          <div className="prose" dangerouslySetInnerHTML={{ __html: article.content }} />
        ) : (
          <p>{article.excerpt || 'No content available.'}</p>
        )}
        <section className="mt-12">
          <h2 className="text-2xl font-semibold mb-4">Related Articles</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {related.slice(0, 3).map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
