// types.ts – shared TypeScript types for the project
export type ArticleStatus = 'draft' | 'in_review' | 'approved' | 'scheduled' | 'published' | 'archived';

export type Article = {
  id: string;
  slug?: string; // optional URL-friendly identifier
  title: string;
  category: string;
  author: string;
  authorBio?: string;
  readTime: string;
  imageUrl: string;
  excerpt?: string;
  content?: string; // HTML or markdown processed later
  status?: ArticleStatus;
  scheduledAt?: string;
  publicationDate?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImage?: string;
};
