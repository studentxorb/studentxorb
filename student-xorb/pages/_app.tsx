import '../styles/globals.css';
import type { AppProps } from 'next/app';
import { DefaultSeo } from 'next-seo';
import seoConfig from '../next-seo.config';
import LayoutPublic from '../components/LayoutPublic';
import AdminLayout from '../components/AdminLayout';
import { useRouter } from 'next/router';
import '../styles/admin.css';

export default function MyApp({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const isAdminRoute = router.pathname === '/admin' || router.pathname.startsWith('/admin/');

  return (
    <>
      <DefaultSeo {...seoConfig} />
      {isAdminRoute ? (
        <AdminLayout>
          <Component {...pageProps} />
        </AdminLayout>
      ) : (
        <LayoutPublic>
          <Component {...pageProps} />
        </LayoutPublic>
      )}
    </>
  );
}
