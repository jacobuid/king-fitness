CREATE TABLE workout_art (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  columns INTEGER NOT NULL,
  rows INTEGER NOT NULL,
  mime_type TEXT NOT NULL
);

INSERT INTO workout_art (id, object_key, columns, rows, mime_type)
VALUES ('workout-icons-v1', 'workouts/icons/workout-icons-v1.png', 4, 4, 'image/png');
