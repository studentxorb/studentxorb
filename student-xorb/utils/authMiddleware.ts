import type { User } from '@supabase/supabase-js';
import type { NextApiHandler, NextApiRequest, NextApiResponse } from 'next';
import { getSupabaseAdminClient } from '../lib/supabaseAdminClient';
import { getSupabaseClient, SupabaseConfigurationError } from '../lib/supabaseClient';

export interface AdminApiRequest extends NextApiRequest {
  adminUser?: User;
  adminRoles?: string[];
}

type ProtectedMethods = Record<string, readonly string[]>;

/** Verifies the HttpOnly access token and checks roles from the trusted user_roles view. */
export function withAdminAuth(
  handler: NextApiHandler,
  protectedMethods: ProtectedMethods,
): NextApiHandler {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const allowedRoles = protectedMethods[req.method || ''];
    if (!allowedRoles) {
      return handler(req, res);
    }

    const token = req.cookies?.admin_token;
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized – missing token' });
    }

    let verifiedUser: User;
    let roles: string[];
    try {
      const { data, error } = await getSupabaseClient().auth.getUser(token);
      if (error) {
        const authUnavailable = !error.status || error.status >= 500;
        return res.status(authUnavailable ? 503 : 401).json({
          error: authUnavailable ? 'Authentication service unavailable' : 'Unauthorized – invalid token',
        });
      }
      if (!data.user) {
        return res.status(401).json({ error: 'Unauthorized – invalid token' });
      }
      verifiedUser = data.user;

      const { data: roleRows, error: roleError } = await getSupabaseAdminClient()
        .from('user_roles')
        .select('role_name')
        .eq('user_id', verifiedUser.id);

      if (roleError) {
        return res.status(503).json({ error: 'Authorization service unavailable' });
      }

      roles = (roleRows || []).map((row) => row.role_name).filter(Boolean);
      if (!allowedRoles.some((role) => roles.includes(role))) {
        return res.status(403).json({ error: 'Forbidden' });
      }
    } catch (error) {
      if (error instanceof SupabaseConfigurationError) {
        return res.status(503).json({ error: 'Authentication service is not configured' });
      }
      return res.status(503).json({ error: 'Authentication service unavailable' });
    }

    const adminReq = req as AdminApiRequest;
    adminReq.adminUser = verifiedUser;
    adminReq.adminRoles = roles;
    return handler(adminReq, res);
  };
}
