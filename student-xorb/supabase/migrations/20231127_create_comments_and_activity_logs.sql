-- 20231127_create_comments_and_activity_logs.sql
-- Comments table
CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid REFERENCES articles(id) ON DELETE CASCADE,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  content text NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending, approved, rejected, spam
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Activity logs table
CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  record_type text NOT NULL,
  record_id uuid,
  result text,
  metadata jsonb,
  logged_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on comments
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

-- Authors can insert their own comments (status pending)
CREATE POLICY comment_insert_author ON comments FOR INSERT USING (
  auth.uid() = author_id
);

-- Authors can update/delete their own pending comments
CREATE POLICY comment_update_author ON comments FOR UPDATE USING (
  auth.uid() = author_id AND status = 'pending'
);
CREATE POLICY comment_delete_author ON comments FOR DELETE USING (
  auth.uid() = author_id AND status = 'pending'
);

-- Moderators and above can view all comments
CREATE POLICY comment_select_mod ON comments FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','MODERATOR')
  )
);

-- Moderators and above can change status (approve, reject, spam)
CREATE POLICY comment_update_mod ON comments FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','MODERATOR')
  )
) WITH CHECK (
  NEW.status IN ('approved','rejected','spam')
);

-- Public can read only approved comments
CREATE POLICY comment_select_public ON comments FOR SELECT USING (
  status = 'approved'
);

-- Enable RLS on activity_logs (readable by admin roles only)
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY activity_log_select_admin ON activity_logs FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role_name IN ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR')
  )
);

-- Insert trigger to log actions on key tables (articles, comments, universities, users, settings)
CREATE OR REPLACE FUNCTION log_activity() RETURNS trigger AS $$
DECLARE
  act TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    act := 'CREATE';
  ELSIF TG_OP = 'UPDATE' THEN
    act := 'UPDATE';
  ELSIF TG_OP = 'DELETE' THEN
    act := 'DELETE';
  END IF;

  INSERT INTO activity_logs (
    actor_id,
    action,
    record_type,
    record_id,
    result,
    metadata
  ) VALUES (
    auth.uid(),
    act,
    TG_TABLE_NAME,
    CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END,
    'success',
    jsonb_build_object('old', CASE WHEN TG_OP <> 'INSERT' THEN row_to_json(OLD) END, 'new', CASE WHEN TG_OP <> 'DELETE' THEN row_to_json(NEW) END)
  );
  RETURN NULL; -- AFTER trigger, result ignored
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Attach trigger to relevant tables
CREATE TRIGGER trg_article_log AFTER INSERT OR UPDATE OR DELETE ON articles FOR EACH ROW EXECUTE FUNCTION log_activity();
CREATE TRIGGER trg_comment_log AFTER INSERT OR UPDATE OR DELETE ON comments FOR EACH ROW EXECUTE FUNCTION log_activity();
CREATE TRIGGER trg_university_log AFTER INSERT OR UPDATE OR DELETE ON universities FOR EACH ROW EXECUTE FUNCTION log_activity();
CREATE TRIGGER trg_user_log AFTER INSERT OR UPDATE OR DELETE ON auth.users FOR EACH ROW EXECUTE FUNCTION log_activity();
-- Settings table assumed to be "settings"
CREATE TRIGGER trg_settings_log AFTER INSERT OR UPDATE OR DELETE ON settings FOR EACH ROW EXECUTE FUNCTION log_activity();
