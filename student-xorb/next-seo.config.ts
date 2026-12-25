import { DefaultSeoProps } from 'next-seo';
import { sitePath } from './utils/sitePath';

const config: DefaultSeoProps = {
  titleTemplate: "%s | Student X'Orb",
  defaultTitle: "Student X'Orb – Educational Insights",
  description: "Insightful articles, expert opinions, and the latest trends shaping education worldwide.",
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: `https://studentxorb.com${sitePath('')}`,
    site_name: "Student X'Orb",
    images: [
      {
        url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
        width: 1200,
        height: 630,
        alt: 'Student X\'Orb hero image',
      },
    ],
  },
  twitter: {
    handle: '@studentxorb',
    site: '@studentxorb',
    cardType: 'summary_large_image',
  },
};

export default config;
