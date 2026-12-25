import React from 'react';
import Link from 'next/link';

export default function PremiumBanner() {
  return (
    <section className="bg-primary text-white text-center py-6 rounded-lg mb-8">
      <h2 className="text-2xl font-bold mb-2">Unlock Premium Educational Content</h2>
      <p className="mb-4">Get unlimited access to in‑depth analyses, expert interviews, and exclusive resources.</p>
      <Link href="/subscribe" className="inline-block bg-white text-primary font-semibold px-6 py-2 rounded">
        Subscribe Now
      </Link>
    </section>
  );
}
