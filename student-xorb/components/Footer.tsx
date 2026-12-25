import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-white py-6">
      <div className="max-w-7xl mx-auto px-4 text-center">
        <p>© 2026 Student X&apos;Orb – All rights reserved.</p>
        <nav className="mt-2 space-x-4">
          <Link href="/" className="hover:underline">Home</Link>
          <a href="/about" className="hover:underline">About</a>
          <a href="/contact" className="hover:underline">Contact</a>
          <a href="/privacy" className="hover:underline">Privacy</a>
        </nav>
      </div>
    </footer>
  );
}
