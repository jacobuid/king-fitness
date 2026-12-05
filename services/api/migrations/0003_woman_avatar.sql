CREATE TABLE profile_settings_updated (
  user_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT 'man' CHECK (avatar IN ('man','woman','boy','girl')),
  pin_hash TEXT,
  pin_salt TEXT,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, profile_id)
);

INSERT INTO profile_settings_updated
SELECT user_id, profile_id, name,
  CASE WHEN avatar = 'lady' THEN 'woman' ELSE avatar END,
  pin_hash, pin_salt, failed_attempts, locked_until
FROM profile_settings;

DROP TABLE profile_settings;
ALTER TABLE profile_settings_updated RENAME TO profile_settings;
