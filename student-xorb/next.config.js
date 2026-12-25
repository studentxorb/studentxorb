const basePath = process.env.NEXT_PUBLIC_JOURNAL_BASE_PATH ?? '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath,
  bundlePagesRouterDependencies: true,
  transpilePackages: ['next-seo'],
  trailingSlash: true,
  env: { NEXT_PUBLIC_JOURNAL_BASE_PATH: basePath },
  async redirects() {
    if (basePath) return [];

    return [
      { source: '/journal/:path*', destination: '/:path*/', permanent: true },
      ...['auth', 'onboarding', 'profile'].map((path) => ({
        source: `/${path}/`,
        destination: `/college-planner/${path}/`,
        permanent: true,
      })),
      ...['f', 'd', 's'].map((key) => ({
        source: '/',
        has: [{ type: 'query', key }],
        destination: '/college-planner/',
        permanent: true,
      })),
    ];
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
  },
};
module.exports = nextConfig;
