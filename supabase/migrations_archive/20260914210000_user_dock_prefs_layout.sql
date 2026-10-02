-- Command Dock icon/layout prefs. Live table still uses the 00012 shape
-- (user_id + dock_order) because 00014's rewrite never applied.

SET lock_timeout = '5s';

ALTER TABLE public.user_dock_prefs
  ADD COLUMN IF NOT EXISTS layout jsonb NOT NULL DEFAULT '{"actions":[],"collapsed":false}'::jsonb;

NOTIFY pgrst, 'reload schema';
