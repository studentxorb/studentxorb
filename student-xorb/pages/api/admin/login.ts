import type { NextApiRequest, NextApiResponse } from 'next';
import { sitePath } from '../../../utils/sitePath';
import { getSupabaseClient } from '../../../lib/supabaseClient';
import { serialize } from 'cookie';

// POST /api/admin/login
// Body: { email, password }
// Returns 200 with Set-Cookie containing supabase access token (httpOnly)
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const { email, password } = req.body as { email: string; password: string };
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  let supabase;
  try {
    supabase = getSupabaseClient();
  } catch {
    return res.status(500).json({ error: 'Unable to create session' });
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  // Create a signed, httpOnly cookie with the access token
  const token = data.session?.access_token;
  if (!token) {
    return res.status(500).json({ error: 'Unable to create session' });
  }

  const cookie = serialize('admin_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: sitePath('/'),
    maxAge: data.session.expires_in,
  });

  res.setHeader('Set-Cookie', cookie);
  return res.status(200).json({ message: 'Logged in' });
}
