import Link from 'next/link';

export default function FooterPublic() {
  return (
    <footer className="public-footer">
      <div className="editorial-wrap footer-main">
        <div className="footer-brand-block">
          <Link href="/" className="footer-brand">Student X&apos;Orb</Link>
          <p>Discover more. Choose better. Become more.</p>
        </div>
        <div className="footer-link-group">
          <h2>Explore</h2>
          <Link href="/#latest">Latest stories</Link>
          <Link href="/#categories">Categories</Link>
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
        </div>
        <div className="footer-link-group">
          <h2>Information</h2>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms of service</Link>
          <Link href="/#newsletter">Newsletter</Link>
        </div>
      </div>
      <div className="editorial-wrap footer-bottom">
        <span>© {new Date().getFullYear()} Student X&apos;Orb</span>
        <span>An independent student journal</span>
      </div>
    </footer>
  );
}
