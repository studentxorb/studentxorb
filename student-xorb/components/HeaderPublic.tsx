import Link from 'next/link';
import { sitePath } from '../utils/sitePath';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useState, type FormEvent } from 'react';
import { Bars3Icon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/#latest', label: 'Latest' },
  { href: '/#categories', label: 'Categories' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export default function HeaderPublic() {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = searchTerm.trim();
    setMobileOpen(false);
    setSearchOpen(false);
    void router.push(query ? `/?q=${encodeURIComponent(query)}#latest` : '/#latest');
  };

  return (
    <>
      <Head>
        <link rel="icon" href={sitePath('/favicon.svg')} type="image/svg+xml" />
      </Head>
      <header className="public-header">
      <div className="editorial-wrap masthead">
        <div className="masthead-topline">
          <span className="masthead-edition">An independent student journal</span>
          <Link href="/" className="masthead-brand" aria-label="Student X'Orb home">
            Student X&apos;Orb
          </Link>
          <button
            type="button"
            className="search-toggle"
            aria-expanded={searchOpen}
            aria-controls="site-search-panel"
            onClick={() => setSearchOpen((open) => !open)}
          >
            <MagnifyingGlassIcon aria-hidden="true" />
            <span>Search</span>
          </button>
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <XMarkIcon aria-hidden="true" /> : <Bars3Icon aria-hidden="true" />}
          </button>
        </div>

        <div className={`masthead-navigation ${mobileOpen ? 'is-open' : ''}`}>
          <nav aria-label="Main navigation" className="primary-navigation">
            {navLinks.map((link) => (
              <Link key={link.label} href={link.href} onClick={() => setMobileOpen(false)}>
                {link.label}
              </Link>
            ))}
            <a href="/college-planner/">College Planner</a>
          </nav>
          <span className="masthead-tagline">Curiosity for what comes next</span>
        </div>

        {searchOpen && (
          <div className="search-panel" id="site-search-panel">
            <form role="search" onSubmit={handleSearch}>
              <label htmlFor="site-search">Search the journal</label>
              <div className="search-field-row">
                <input
                  autoFocus
                  id="site-search"
                  name="q"
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Try a topic, title or author"
                />
                <button type="submit" className="editorial-button">Search</button>
              </div>
            </form>
          </div>
        )}
      </div>
      </header>
    </>
  );
}
