const basePath = process.env.NEXT_PUBLIC_JOURNAL_BASE_PATH ?? '/journal';

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath,
  bundlePagesRouterDependencies: true,
  transpilePackages: ['next-seo'],
  trailingSlash: Boolean(basePath),
  env: { NEXT_PUBLIC_JOURNAL_BASE_PATH: basePath },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
  },
};
module.exports = nextConfig;
