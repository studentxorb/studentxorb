import type { NextApiRequest, NextApiResponse } from 'next';
import { sitePath } from '../../../utils/sitePath';
import { serialize } from 'cookie';

// POST /api/admin/logout
export default async function handler(_req: NextApiRequest, res: NextApiResponse) {
  if (_req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${_req.method} Not Allowed`);
  }

  const cookie = serialize('admin_token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: sitePath('/'),
    expires: new Date(0),
  });
  res.setHeader('Set-Cookie', cookie);
  return res.status(200).json({ message: 'Logged out' });
}
