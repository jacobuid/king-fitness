ALTER TABLE plan_exercises ADD COLUMN sets INTEGER
  CHECK (sets IS NULL OR (sets BETWEEN 1 AND 999));
ALTER TABLE plan_exercises ADD COLUMN reps INTEGER
  CHECK (reps IS NULL OR (reps BETWEEN 1 AND 9999));
ALTER TABLE plan_exercises ADD COLUMN work_seconds INTEGER
  CHECK (work_seconds IS NULL OR (work_seconds BETWEEN 1 AND 86400));
ALTER TABLE plan_exercises ADD COLUMN rest_seconds INTEGER NOT NULL DEFAULT 0
  CHECK (rest_seconds BETWEEN 0 AND 86400);
