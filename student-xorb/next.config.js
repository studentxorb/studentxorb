// Simplified Next.js config without next-pwa to avoid Vite loading stray config
/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
  },
  // other Next.js settings can be added here as needed
};
module.exports = nextConfig;
