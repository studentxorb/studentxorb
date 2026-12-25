import type { NextApiResponse } from 'next';
import { AdminApiRequest, withAdminAuth } from '../../../utils/authMiddleware';
import { ADMIN_SESSION_ROLES } from '../../../utils/articlePermissions';

function handler(req: AdminApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  return res.status(200).json({ roles: req.adminRoles || [] });
}

export default withAdminAuth(handler, { GET: ADMIN_SESSION_ROLES });
