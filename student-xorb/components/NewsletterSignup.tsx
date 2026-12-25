import { useState, type FormEvent } from 'react';
import { sitePath } from '../utils/sitePath';

export default function NewsletterSignup() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.includes('@')) {
      setStatus('Please enter a valid email address');
      return;
    }

    try {
      const response = await fetch(sitePath('/api/subscribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (response.ok) {
        setStatus('Thank you! You are now subscribed.');
        setEmail('');
      } else {
        const error = await response.json();
        setStatus(`Error: ${error.error || 'Unable to subscribe'}`);
      }
    } catch {
      setStatus('Network error — try again later');
    }
  };

  return (
    <section className="newsletter-section" aria-labelledby="newsletter-title">
      <div className="newsletter-copy">
        <p className="section-kicker">A thoughtful note, now and then</p>
        <h2 id="newsletter-title">Make room for a new perspective.</h2>
        <p>Get the latest stories from Student X&apos;Orb in your inbox.</p>
      </div>
      <form className="newsletter-form" onSubmit={handleSubmit}>
        <label className="visually-hidden" htmlFor="newsletter-email">Email address</label>
        <div className="newsletter-form-row">
          <input
            id="newsletter-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Your email address"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <button type="submit" className="editorial-button">Subscribe <span aria-hidden="true">→</span></button>
        </div>
        <p className="newsletter-note">By subscribing, you agree to receive updates from Student X&apos;Orb.</p>
        {status && <p className="newsletter-status" role="status" aria-live="polite">{status}</p>}
      </form>
    </section>
  );
}
