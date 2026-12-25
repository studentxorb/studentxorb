-- 20231127_add_roles.sql
-- Add a roles table and role column to users

CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL
);

INSERT INTO roles (name) VALUES
  ('SUPER_ADMIN'),
  ('ADMINISTRATOR'),
  ('EDITOR_IN_CHIEF'),
  ('EDITOR'),
  ('AUTHOR'),
  ('MODERATOR')
ON CONFLICT (name) DO NOTHING;

-- Add role_id to auth.users (Supabase's built‑in users table)
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS role_id uuid REFERENCES roles(id);

-- Create a convenient view for role name
CREATE VIEW user_roles AS
SELECT u.id AS user_id, r.name AS role_name
FROM auth.users u
LEFT JOIN roles r ON u.role_id = r.id;
