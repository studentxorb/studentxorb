-- 20231127_add_analyst_role.sql
-- Add ANALYST role for read‑only analytics access
INSERT INTO roles (name) VALUES ('ANALYST')
ON CONFLICT (name) DO NOTHING;
