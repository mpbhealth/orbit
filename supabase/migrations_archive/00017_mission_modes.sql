-- =============================================================================
-- MISSION MODES - Context-Switching for Station Experience
-- Migration: 00017_mission_modes.sql
-- =============================================================================
-- Adds Mission Modes that allow users to quickly reconfigure their Station
-- into context-specific layouts: Focus, Triage, Leadership, Deep Work
-- =============================================================================

-- ============================================================================
-- ENUM FOR MISSION MODES
-- ============================================================================

CREATE TYPE mission_mode AS ENUM (
  'command',      -- Default: Full Station view
  'focus',        -- Hides distractions, shows only current task with Pomodoro
  'triage',       -- Queue-first view for processing tickets/leads
  'leadership',   -- Team workload + escalations + KPI overview
  'deep_work'     -- DND + hidden notifications + minimized dock
);

-- ============================================================================
-- ADD MISSION MODE TO USER STATIONS
-- ============================================================================

ALTER TABLE user_stations 
ADD COLUMN IF NOT EXISTS active_mission_mode mission_mode NOT NULL DEFAULT 'command';

ALTER TABLE user_stations 
ADD COLUMN IF NOT EXISTS mission_mode_config JSONB NOT NULL DEFAULT '{
  "focus": {
    "pomodoroMinutes": 25,
    "breakMinutes": 5,
    "hideNotifications": true,
    "hideDock": false,
    "showOnlyCurrentTask": true
  },
  "triage": {
    "showQueuesFirst": true,
    "autoClaimEnabled": false,
    "slaWarningMinutes": 30
  },
  "leadership": {
    "showTeamWorkload": true,
    "showEscalations": true,
    "showKPIs": true,
    "refreshIntervalSeconds": 60
  },
  "deep_work": {
    "dndEnabled": true,
    "hideNotifications": true,
    "minimizeDock": true,
    "blockDuration": 90
  }
}'::jsonb;

-- Track when mission mode was activated (for analytics)
ALTER TABLE user_stations 
ADD COLUMN IF NOT EXISTS mission_mode_activated_at TIMESTAMPTZ;

-- ============================================================================
-- MISSION MODE SESSIONS (Track time spent in each mode)
-- ============================================================================

CREATE TABLE mission_mode_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES user_stations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode mission_mode NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_minutes INTEGER GENERATED ALWAYS AS (
    CASE 
      WHEN ended_at IS NOT NULL 
      THEN EXTRACT(EPOCH FROM (ended_at - started_at)) / 60
      ELSE NULL
    END
  ) STORED,
  -- Pomodoro-specific tracking for focus mode
  pomodoro_cycles_completed INTEGER DEFAULT 0,
  tasks_completed_during INTEGER DEFAULT 0,
  notes TEXT
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_mission_mode_sessions_station ON mission_mode_sessions(station_id);
CREATE INDEX idx_mission_mode_sessions_user ON mission_mode_sessions(user_id);
CREATE INDEX idx_mission_mode_sessions_mode ON mission_mode_sessions(mode);
CREATE INDEX idx_mission_mode_sessions_active ON mission_mode_sessions(user_id, ended_at) WHERE ended_at IS NULL;
CREATE INDEX idx_user_stations_mission_mode ON user_stations(active_mission_mode);

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

/**
 * Activate a mission mode for a user's station
 */
CREATE OR REPLACE FUNCTION activate_mission_mode(
  p_station_id UUID,
  p_mode mission_mode
)
RETURNS UUID AS $$
DECLARE
  v_user_id UUID;
  v_session_id UUID;
BEGIN
  -- Get station owner
  SELECT user_id INTO v_user_id FROM user_stations WHERE id = p_station_id;
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Station not found';
  END IF;
  
  -- End any active session
  UPDATE mission_mode_sessions
  SET ended_at = NOW()
  WHERE station_id = p_station_id AND ended_at IS NULL;
  
  -- Update station mode
  UPDATE user_stations
  SET active_mission_mode = p_mode,
      mission_mode_activated_at = NOW()
  WHERE id = p_station_id;
  
  -- Create new session if not command mode (default)
  IF p_mode != 'command' THEN
    INSERT INTO mission_mode_sessions (station_id, user_id, mode)
    VALUES (p_station_id, v_user_id, p_mode)
    RETURNING id INTO v_session_id;
  END IF;
  
  RETURN v_session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

/**
 * End current mission mode session
 */
CREATE OR REPLACE FUNCTION end_mission_mode(p_station_id UUID)
RETURNS void AS $$
BEGIN
  -- End any active session
  UPDATE mission_mode_sessions
  SET ended_at = NOW()
  WHERE station_id = p_station_id AND ended_at IS NULL;
  
  -- Reset to command mode
  UPDATE user_stations
  SET active_mission_mode = 'command',
      mission_mode_activated_at = NULL
  WHERE id = p_station_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

/**
 * Get mission mode stats for a user (for gamification)
 */
CREATE OR REPLACE FUNCTION get_mission_mode_stats(p_user_id UUID)
RETURNS TABLE (
  mode mission_mode,
  total_sessions BIGINT,
  total_minutes NUMERIC,
  avg_session_minutes NUMERIC,
  tasks_completed BIGINT,
  pomodoro_cycles BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    mms.mode,
    COUNT(*)::BIGINT as total_sessions,
    COALESCE(SUM(mms.duration_minutes), 0)::NUMERIC as total_minutes,
    COALESCE(AVG(mms.duration_minutes), 0)::NUMERIC as avg_session_minutes,
    COALESCE(SUM(mms.tasks_completed_during), 0)::BIGINT as tasks_completed,
    COALESCE(SUM(mms.pomodoro_cycles_completed), 0)::BIGINT as pomodoro_cycles
  FROM mission_mode_sessions mms
  WHERE mms.user_id = p_user_id
    AND mms.ended_at IS NOT NULL
  GROUP BY mms.mode;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE mission_mode_sessions ENABLE ROW LEVEL SECURITY;

-- Users can view their own sessions
CREATE POLICY "Users can view own mission mode sessions"
  ON mission_mode_sessions FOR SELECT
  USING (user_id = auth.uid());

-- Users can create their own sessions
CREATE POLICY "Users can create own mission mode sessions"
  ON mission_mode_sessions FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Users can update their own sessions
CREATE POLICY "Users can update own mission mode sessions"
  ON mission_mode_sessions FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- GRANT EXECUTE ON FUNCTIONS
-- ============================================================================

GRANT EXECUTE ON FUNCTION activate_mission_mode(UUID, mission_mode) TO authenticated;
GRANT EXECUTE ON FUNCTION end_mission_mode(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_mission_mode_stats(UUID) TO authenticated;



