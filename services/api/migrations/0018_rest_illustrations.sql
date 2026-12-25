CREATE TABLE rest_illustrations (
  avatar TEXT PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL
);

INSERT INTO rest_illustrations (avatar, object_key, width, height) VALUES
  ('man', 'workouts/rest/man-rest.png', 1144, 1375),
  ('woman', 'workouts/rest/woman-rest.png', 1141, 1379),
  ('boy', 'workouts/rest/boy-rest.png', 1141, 1379),
  ('girl', 'workouts/rest/girl-rest.png', 1131, 1391);
