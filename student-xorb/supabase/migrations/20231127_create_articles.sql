-- 20231127_create_articles.sql
-- Articles table with role-aware fields
CREATE TABLE IF NOT EXISTS articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  subtitle text,
  excerpt text,
  body text NOT NULL,
  featured_image text,
  image_caption text,
  image_alt text,
  category_id uuid REFERENCES categories(id),
  author_id uuid REFERENCES auth.users(id),
  publication_date timestamp with time zone,
  scheduled_date timestamp with time zone,
  seo_title text,
  seo_description text,
  og_image text,
  is_featured boolean DEFAULT false,
  is_trending boolean DEFAULT false,
  status text NOT NULL DEFAULT 'draft', -- draft, review, approved, scheduled, published, archived
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- RLS policies based on roles
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;

-- Everyone can SELECT published articles and drafts they own
CREATE POLICY "select_published" ON articles FOR SELECT USING (
  status = 'published' OR (auth.uid() = author_id AND status IN ('draft','review','approved','scheduled','archived'))
);

-- INSERT: only SUPER_ADMIN, ADMINISTRATOR, EDITOR_IN_CHIEF, EDITOR, AUTHOR
CREATE POLICY "insert_allowed" ON articles FOR INSERT USING (
  EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role_name IN ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','AUTHOR')
  )
);

-- UPDATE: role‑based rules
-- SUPER_ADMIN & ADMINISTRATOR can update any column
CREATE POLICY "update_admin" ON articles FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role_name IN ('SUPER_ADMIN','ADMINISTRATOR')
  )
);

-- EDITOR_IN_CHIEF can change status to 'published' or 'archived'
CREATE POLICY "update_eic" ON articles FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role_name = 'EDITOR_IN_CHIEF'
  )
) WITH CHECK (
  NEW.status IN ('published','archived')
);

-- EDITOR can edit content and move to 'review'
CREATE POLICY "update_editor" ON articles FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role_name = 'EDITOR'
  )
) WITH CHECK (
  NEW.status IN ('draft','review','approved','scheduled')
);

-- AUTHOR can edit their own drafts and submit for review
CREATE POLICY "update_author" ON articles FOR UPDATE USING (
  auth.uid() = author_id AND status = 'draft'
) WITH CHECK (
  NEW.status IN ('draft','review')
);

-- MODERATOR can update comments (policy for comments table is defined separately)
