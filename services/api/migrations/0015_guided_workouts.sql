ALTER TABLE workout_plans ADD COLUMN description TEXT NOT NULL DEFAULT '';

CREATE TABLE workout_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  workout_id TEXT NOT NULL,
  workout_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  exercises TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','abandoned')),
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  duration_seconds INTEGER,
  exercises_completed INTEGER,
  sets_completed INTEGER,
  reps_completed INTEGER
);
CREATE INDEX workout_runs_profile ON workout_runs(user_id, profile_id, started_at DESC);
