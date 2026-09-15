-- Per-user Learn Mode: hover/click explanations on live UI.
-- Distinct from workspaces.training_mode (admin practice-workspace banner).

SET lock_timeout = '5s';

ALTER TABLE public.user_help_state
  ADD COLUMN IF NOT EXISTS learn_mode BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.user_help_state.learn_mode IS
  'When true, LearnSpots show hover cards and instruction chips on the live UI.';
