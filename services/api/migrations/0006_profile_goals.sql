ALTER TABLE profile_settings ADD COLUMN goals TEXT NOT NULL DEFAULT '[]'
  CHECK (json_valid(goals) AND json_type(goals) = 'array');

UPDATE profile_settings SET goals = json_array(goal) WHERE goal IS NOT NULL;
