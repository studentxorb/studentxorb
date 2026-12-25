# Student X'Orb – Forbes‑style Educational Site

This repository contains a **Next.js 13** starter that mimics the look‑and‑feel of **forbes.com** for an educational portal.

## What’s included
- Tailwind CSS with a custom primary color (`#0a2540`).
- Header, Hero banner, and reusable `ArticleCard` components.
- Sample article data (`data/articles.json`).
- SEO configuration via `next-seo`.
- TypeScript support.

## Getting started (run on a machine with internet access)
1. Open a terminal in the project root:
   ```bash
   cd student-xorb
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   The site will be available at `http://localhost:3000`.

## Deploying
- Push the repo to GitHub (or any Git host).
- Connect the repository to **Vercel** (or Netlify). The platform will automatically build and provide a preview URL.
- Add your purchased domain (e.g., `studentxorb.com`) in the Vercel dashboard – HTTPS is provisioned automatically.

## Next steps you may want to implement
- Replace the sample data with a real headless CMS (Sanity, Contentful, etc.).
- Add pagination, category pages, author profiles, and a search bar.
- Implement authentication for an admin/editor dashboard (e.g., using **NextAuth.js**).
- Set up analytics (Google Analytics, Plausible) by inserting the tracking script in `pages/_app.tsx`.

Feel free to let me know which feature you’d like to add next, and I’ll create the required files or guide you through the implementation.
