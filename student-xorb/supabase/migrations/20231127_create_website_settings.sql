-- 20231127_create_website_settings.sql
-- Website settings table (single row configuration)
CREATE TABLE IF NOT EXISTS website_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_title text NOT NULL DEFAULT 'Student X\'Orb',
  brand_logo text,                 -- URL to logo image
  favicon text,                    -- URL to favicon
  contact_email text,
  contact_phone text,
  contact_address text,
  social_links jsonb,               -- e.g., {"twitter":"...","facebook":"..."}
  brand_color text,
  footer_html text,
  seo_defaults jsonb,              -- default meta tags, etc.
  email_provider jsonb,            -- encrypted credentials (e.g., {"service":"SendGrid","api_key":"..."})
  maintenance_mode boolean DEFAULT false,
  legal_pages jsonb,               -- {"terms":"/terms","privacy":"/privacy"}
  privacy_settings jsonb,         -- GDPR related flags
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Ensure only one settings row (optional constraint)
CREATE UNIQUE INDEX IF NOT EXISTS uniq_website_settings ON website_settings ((1));

-- RLS: only privileged roles may read/write
ALTER TABLE website_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY settings_select_admin ON website_settings FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR')
  )
);

CREATE POLICY settings_update_admin ON website_settings FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR')
  )
) WITH CHECK (true);

CREATE POLICY settings_insert_admin ON website_settings FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR')
  )
);

-- Contact form submissions
CREATE TABLE IF NOT EXISTS contact_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  subject text,
  message text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

-- RLS for contact submissions: public can insert, admin can read
ALTER TABLE contact_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY contact_insert_public ON contact_submissions FOR INSERT WITH CHECK (true);
CREATE POLICY contact_select_admin ON contact_submissions FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','MODERATOR')
  )
);

-- Support requests (similar structure)
CREATE TABLE IF NOT EXISTS support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id),
  subject text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'open', -- open, in_progress, resolved, closed
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE support_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY support_insert_user ON support_requests FOR INSERT USING (
  auth.uid() IS NOT NULL
) WITH CHECK (
  status = 'open'
);
CREATE POLICY support_select_admin ON support_requests FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','MODERATOR')
  )
);
CREATE POLICY support_update_admin ON support_requests FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','MODERATOR')
  )
) WITH CHECK (TRUE);
